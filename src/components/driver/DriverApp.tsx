import { useEffect, useRef, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { LogOut, MapPin, Phone, Clock, Archive, Truck, RefreshCw, Map, CheckCircle, Navigation, Key } from 'lucide-react';
import { Input } from '@/components/ui/input';
import { Tabs, TabsList, TabsTrigger, TabsContent } from '@/components/ui/tabs';
import { useToast } from '@/hooks/use-toast';
import { supabase } from '@/integrations/supabase/client';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from '@/components/ui/dialog';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Info } from 'lucide-react';
import { useDriverLocation } from '@/hooks/useDriverLocation';
import { useAuth } from '@/context/AuthContext';
import DriverMapModal from './DriverMapModal';
import DriverSettingsPage from './DriverSettingsPage';
import { Settings } from 'lucide-react';

type OrderStatus =
  | 'pending_restaurant'
  | 'preparing'
  | 'ready_for_delivery'
  | 'in_transit'
  | 'delivered'
  | 'received'
  | 'rejected';

interface Order {
  id: number;
  customer_id: number;
  driver_id: number | null;
  type: string;
  quantity: number;
  total_price: number;
  notes: string | null;
  status: OrderStatus;
  address: string;
  customer_phone: string;
  delivered_at: string | null;
  created_at: string;
  updated_at: string;
}

interface Customer {
  id: number;
  name: string;
  phone: string;
}

interface DriverAppProps {
  onLogout: () => void;
}

const STATUS_LABELS: Record<OrderStatus, string> = {
  pending_restaurant: 'بانتظار قبول المخبز',
  preparing: 'قيد التحضير - متاح للقبول',
  ready_for_delivery: 'جاهز للتوصيل - متاح للقبول',
  in_transit: 'قيد التوصيل',
  delivered: 'تم التسليم',
  received: 'تم الاستلام',
  rejected: 'مرفوض',
};

const DriverApp = ({ onLogout }: DriverAppProps) => {
  const [orders, setOrders] = useState<Order[]>([]);
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [claimingId, setClaimingId] = useState<number | null>(null);
  const [lostOrders, setLostOrders] = useState<Record<number, true>>({});
  const [lostByName, setLostByName] = useState<Record<number, string>>({});
  const [myDriverId, setMyDriverId] = useState<number | null>(null);
  const [showSettings, setShowSettings] = useState(false);
  const [showCompletionModal, setShowCompletionModal] = useState(false);
  const [completingOrderId, setCompletingOrderId] = useState<number | null>(null);
  const [showCodeModal, setShowCodeModal] = useState(false);
  const [confirmationCode, setConfirmationCode] = useState('');
  const [codeInput, setCodeInput] = useState('');
  const [codeError, setCodeError] = useState('');
  const [isSendingCode, setIsSendingCode] = useState(false);
  const [isVerifyingCode, setIsVerifyingCode] = useState(false);
  const [showMapModal, setShowMapModal] = useState(false);
  const [selectedOrderForMap, setSelectedOrderForMap] = useState<Order | null>(null);
  const { toast } = useToast();
  const { user, session, getUserType, isLoading: authLoading } = useAuth();
  const activeUser = user ?? session?.user ?? null;
  const logoutTriggered = useRef(false);
  
  const {
    isTracking,
    error: locationError,
    startTracking,
    stopTracking,
  } = useDriverLocation({
    driverId: activeUser?.id || '',
    isActive: true,
  });

  useEffect(() => {
    const initializeDriver = async () => {
      if (authLoading) return;

      if (!activeUser) {
        if (logoutTriggered.current) return;
        logoutTriggered.current = true;
        toast({
          title: 'جلسة منتهية',
          description: 'انتهت جلستك. يرجى تسجيل الدخول مرة أخرى.',
          variant: 'destructive',
        });
        setTimeout(() => onLogout(), 2000);
        return;
      }

      logoutTriggered.current = false;

      const userType = getUserType();
      if (userType !== 'driver') {
        toast({
          title: 'غير مخول',
          description: 'هذا التطبيق مخصص للسائقين فقط.',
          variant: 'destructive',
        });
        setTimeout(() => onLogout(), 2000);
        return;
      }

      // Check suspension
      const { data: did } = await supabase.rpc('get_driver_id_from_auth');
      if (did) {
        const { data: drv } = await supabase.from('drivers').select('suspended').eq('id', did).maybeSingle();
        if (drv?.suspended) {
          toast({
            title: 'الحساب موقوف',
            description: 'تم تجميد حسابك مؤقتاً. يرجى التواصل مع الإدارة.',
            variant: 'destructive',
          });
          setTimeout(() => onLogout(), 2500);
          return;
        }
      }

      await fetchOrders();
      await fetchCustomers();
      setIsLoading(false);
    };

    initializeDriver();
  }, [activeUser, authLoading, getUserType, onLogout, toast]);

  useEffect(() => {
    if (!activeUser) return;

    let channel: ReturnType<typeof supabase.channel> | null = null;

    const subscribeRealtime = async () => {
      const { data: driverId } = await supabase.rpc('get_driver_id_from_auth');
      if (!driverId) return;
      setMyDriverId(Number(driverId));

      channel = supabase
        .channel(`driver-orders-changes:${activeUser.id}`)
        .on(
          'postgres_changes',
          { event: '*', schema: 'public', table: 'orders' },
          (payload) => {
            const ev = payload.eventType;
            const newRow: any = payload.new || {};
            const oldRow: any = payload.old || {};

            if (ev === 'UPDATE' && newRow.status === 'received') {
              toast({
                title: 'تم استلام الطلب ✅',
                description: `تم تأكيد استلام الطلب #${newRow.id} من قبل العميل`,
              });
            }

            // First-driver-wins UI: if an unassigned order just became assigned
            // to someone else, mark it as lost so the button disables, then
            // remove it from the list shortly after.
            if (
              ev === 'UPDATE' &&
              oldRow.driver_id == null &&
              newRow.driver_id != null &&
              Number(newRow.driver_id) !== Number(driverId)
            ) {
              setLostOrders((prev) => ({ ...prev, [newRow.id]: true }));
              // Look up the claimer name for the disabled button text
              supabase.rpc('get_driver_name', { _driver_id: newRow.driver_id }).then(({ data }) => {
                if (data) setLostByName((prev) => ({ ...prev, [newRow.id]: String(data) }));
              });
              setTimeout(() => {
                setOrders((prev) => prev.filter((o) => o.id !== newRow.id));
                setLostOrders((prev) => {
                  const next = { ...prev };
                  delete next[newRow.id];
                  return next;
                });
                setLostByName((prev) => {
                  const next = { ...prev };
                  delete next[newRow.id];
                  return next;
                });
              }, 2000);
              return;
            }

            fetchOrders();
          }
        )
        .subscribe();
    };

    subscribeRealtime();

    return () => {
      if (channel) supabase.removeChannel(channel);
    };
  }, [activeUser, toast]);

  const fetchOrders = async () => {
    try {
      const { data, error } = await supabase
        .from('orders')
        .select('*')
        .order('created_at', { ascending: false });

      if (error) throw error;
      setOrders(data || []);
    } catch (error) {
      console.error('Error fetching orders:', error);
      toast({
        title: "خطأ في جلب الطلبات",
        description: "حدث خطأ أثناء جلب الطلبات",
        variant: "destructive",
      });
    }
  };

  const fetchCustomers = async () => {
    try {
      const { data, error } = await supabase
        .from('customers')
        .select('*');

      if (error) throw error;
      setCustomers(data || []);
    } catch (error) {
      console.error('Error fetching customers:', error);
      toast({
        title: "خطأ في جلب بيانات العملاء",
        description: "حدث خطأ أثناء جلب بيانات العملاء",
        variant: "destructive",
      });
    }
  };

  const handleOrderAction = async (orderId: number, action: 'accept' | 'reject' | 'deliver' | 'start_delivery') => {
    try {
      let updateData: Partial<Order> = {};
      
      if (action === 'accept') {
        // Atomic claim: first driver wins
        setClaimingId(orderId);
        try {
          const { data: claimed, error: claimErr } = await supabase.rpc('claim_order', { _order_id: orderId });
          if (claimErr) throw claimErr;
          if (!claimed) {
            // Someone else got it first — disable then remove
            setLostOrders((prev) => ({ ...prev, [orderId]: true }));
            setTimeout(() => {
              setOrders((prev) => prev.filter((o) => o.id !== orderId));
              setLostOrders((prev) => {
                const next = { ...prev };
                delete next[orderId];
                return next;
              });
            }, 1200);
            return;
          }
          await fetchOrders();
          toast({ title: 'تم قبول الطلب', description: 'تم إسناد الطلب إليك' });
        } finally {
          setClaimingId(null);
        }
        return;
      } else if (action === 'reject') {
        // Log detailed information for debugging
        console.log('🔍 Attempting to reject order:', {
          orderId,
          currentUserId: (await supabase.auth.getUser()).data.user?.id,
          timestamp: new Date().toISOString()
        });
        
        updateData = { status: 'rejected' as OrderStatus, driver_id: null };
        
        console.log('📝 Update data for reject:', updateData);
      } else if (action === 'deliver') {
        // Generate confirmation code and send to customer
        setCompletingOrderId(orderId);
        setIsSendingCode(true);
        setCodeInput('');
        setCodeError('');
        
        try {
          const order = orders.find(o => o.id === orderId);
          if (!order) throw new Error('الطلب غير موجود');

          // Generate code server-side (SECURITY DEFINER) + notify customer
          const { data: codeData, error: codeErr } = await supabase.rpc('generate_delivery_code', { _order_id: orderId });
          if (codeErr) throw codeErr;
          setConfirmationCode(String(codeData ?? ''));

          setShowCodeModal(true);
          toast({
            title: 'تم إرسال رمز التأكيد',
            description: `تم إرسال رمز التأكيد إلى الزبون`,
          });
        } catch (err) {
          console.error('Error generating delivery code:', err);
          toast({
            title: 'خطأ',
            description: err instanceof Error ? err.message : 'فشل في إنشاء رمز التأكيد',
            variant: 'destructive',
          });
        } finally {
          setIsSendingCode(false);
        }
        return;
      }

      console.log('🚀 Sending update to database:', {
        table: 'orders',
        orderId,
        updateData,
        action
      });

      const { data: updateResult, error } = await supabase
        .from('orders')
        .update(updateData)
        .eq('id', orderId)
        .select();

      console.log('📊 Database response:', {
        success: !error,
        error: error,
        data: updateResult,
        errorDetails: error ? {
          message: error.message,
          details: error.details,
          hint: error.hint,
          code: error.code
        } : null
      });

      if (error) {
        console.error('❌ Full error object:', JSON.stringify(error, null, 2));
        throw new Error(`فشل التحديث: ${error.message}\nالتفاصيل: ${error.details || 'لا توجد تفاصيل'}\nالرمز: ${error.code || 'غير معروف'}`);
      }

      console.log('✅ Update successful, refreshing orders...');
      await fetchOrders();
      
      toast({
        title: action === 'reject' ? "تم رفض الطلب" : "تم تحديث الطلب",
        description: action === 'reject' ? "تم رفض الطلب" : "تم تحديث حالة الطلب بنجاح"
      });
    } catch (error) {
      console.error('❌ خطأ في تحديث حالة الطلب:', error);
      
      // Show detailed error message
      const errorMessage = error instanceof Error ? error.message : "حدث خطأ أثناء التحديث";
      const errorDetails = error instanceof Error ? error.stack : JSON.stringify(error);
      
      console.error('💥 Stack trace:', errorDetails);
      
      toast({
        title: "فشل تحديث حالة الطلب",
        description: errorMessage,
        variant: "destructive"
      });
    }
  };

  const handleVerifyCode = async () => {
    if (!completingOrderId || !codeInput) return;
    
    setIsVerifyingCode(true);
    setCodeError('');

    try {
      // Verify the code matches
      const { data: codeData, error: fetchErr } = await supabase
        .from('delivery_codes')
        .select('*')
        .eq('order_id', completingOrderId)
        .eq('is_used', false)
        .single();

      if (fetchErr || !codeData) {
        setCodeError('لم يتم العثور على رمز التأكيد');
        return;
      }

      if (codeData.code !== codeInput) {
        setCodeError('رمز التأكيد غير صحيح');
        return;
      }

      // Mark code as used
      await supabase
        .from('delivery_codes')
        .update({ is_used: true })
        .eq('id', codeData.id);

      // Mark order as delivered
      const { error } = await supabase
        .from('orders')
        .update({
          status: 'delivered' as OrderStatus,
          delivered_at: new Date().toISOString()
        })
        .eq('id', completingOrderId);

      if (error) throw error;

      // Send delivery confirmed notification
      const order = orders.find(o => o.id === completingOrderId);
      if (order) {
        await supabase
          .from('notifications')
          .insert({
            customer_phone: order.customer_phone,
            order_id: completingOrderId,
            title: '✅ تم تسليم طلبك',
            message: `تم تسليم طلبك #${completingOrderId} بنجاح. شكراً لاستخدامك خبزك!`,
            type: 'delivered',
          });
      }

      await fetchOrders();
      setShowCodeModal(false);
      setCompletingOrderId(null);
      setCodeInput('');
      setConfirmationCode('');
      
      toast({
        title: "تم إكمال التوصيل",
        description: "تم تأكيد التسليم بنجاح",
      });
    } catch (error) {
      console.error('Error verifying code:', error);
      toast({
        title: "خطأ في التحقق",
        description: "حدث خطأ أثناء التحقق من الرمز",
        variant: "destructive",
      });
    } finally {
      setIsVerifyingCode(false);
    }
  };

  const getCustomerName = (phone: string): string => {
    const customer = customers.find(c => c.phone === phone);
    return customer?.name || phone;
  };

  if (authLoading || isLoading) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary mx-auto mb-4"></div>
          <p className="text-muted-foreground">جاري التحميل...</p>
        </div>
      </div>
    );
  }

  if (showSettings) {
    return <DriverSettingsPage onBack={() => setShowSettings(false)} />;
  }

  return (
    <div className="min-h-screen bg-background overflow-x-hidden">
      <div className="container mx-auto px-3 py-3 sm:p-4 max-w-4xl">
        {/* Header */}
        <div className="sticky top-0 z-30 -mx-3 mb-4 bg-background/95 px-3 py-2 backdrop-blur border-b sm:static sm:mx-0 sm:border-0 sm:bg-transparent sm:px-0 sm:backdrop-blur-none">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              <Truck className="h-5 w-5 sm:h-6 sm:w-6 shrink-0 text-primary" />
              <h1 className="text-lg sm:text-2xl font-bold text-foreground truncate">تطبيق السائق</h1>
            </div>
            <div className="flex items-center gap-1.5 shrink-0">
              <Button
                variant="ghost"
                size="icon"
                onClick={fetchOrders}
                className="h-11 w-11"
                disabled={isLoading}
                aria-label="تحديث"
              >
                <RefreshCw className={`h-5 w-5 ${isLoading ? 'animate-spin' : ''}`} />
              </Button>
              <Button
                variant="outline"
                size="icon"
                onClick={() => setShowMapModal(true)}
                className="h-11 w-11"
                aria-label="الخريطة"
              >
                <Map className="h-5 w-5" />
              </Button>
              <Button
                variant="outline"
                size="icon"
                onClick={() => setShowSettings(true)}
                className="h-11 w-11"
                aria-label="الإعدادات"
              >
                <Settings className="h-5 w-5" />
              </Button>
              <Button
                variant="outline"
                size="icon"
                onClick={onLogout}
                className="h-11 w-11"
                aria-label="تسجيل الخروج"
              >
                <LogOut className="h-5 w-5" />
              </Button>
            </div>
          </div>
        </div>

        {/* Location Status */}
        <Card className="mb-4 sm:mb-6">
          <CardContent className="p-3 sm:p-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0">
                <MapPin className="h-5 w-5 shrink-0 text-primary" />
                <div className="min-w-0">
                  <p className="text-sm font-medium">حالة الموقع</p>
                  {isTracking ? (
                    <p className="text-sm text-muted-foreground">
                      الموقع محدث - {new Date().toLocaleTimeString('ar-IQ')}
                    </p>
                  ) : (
                    <p className="text-sm text-destructive">الموقع غير متاح</p>
                  )}
                </div>
              </div>
              <Button
                variant="outline"
                onClick={isTracking ? stopTracking : startTracking}
                className="h-11 flex-1 sm:flex-none gap-2"
              >
                <RefreshCw className="h-4 w-4" />
                <span>{isTracking ? 'إيقاف التتبع' : 'بدء التتبع'}</span>
              </Button>
            </div>
            {locationError && (
              <p className="text-sm text-destructive mt-2 break-words">{locationError}</p>
            )}
          </CardContent>
        </Card>

        {/* Orders Tabs */}
        <Tabs defaultValue="available" className="w-full">
          <TabsList className="grid w-full grid-cols-3 h-auto gap-1 p-1">
            <TabsTrigger value="available" className="h-11 whitespace-normal px-1 text-xs sm:text-sm leading-tight">الطلبات المتاحة</TabsTrigger>
            <TabsTrigger value="active" className="h-11 whitespace-normal px-1 text-xs sm:text-sm leading-tight">طلباتي الحالية</TabsTrigger>
            <TabsTrigger value="completed" className="h-11 whitespace-normal px-1 text-xs sm:text-sm leading-tight">الطلبات المكتملة</TabsTrigger>
          </TabsList>

          {/* Available Orders */}
          <TabsContent value="available" className="space-y-4 mt-4">
            {orders
              .filter(order => ['preparing', 'ready_for_delivery', 'in_transit'].includes(order.status) && order.driver_id == null)
              .map(order => (
                <Card key={order.id} className="border-l-4 border-l-primary overflow-hidden">
                  <CardHeader className="p-3 pb-2 sm:p-6 sm:pb-3">
                    <div className="flex justify-between items-start gap-2">
                      <CardTitle className="text-base sm:text-lg truncate">طلب رقم #{order.id}</CardTitle>
                      <Badge variant="secondary" className="shrink-0 whitespace-nowrap text-[11px]">{STATUS_LABELS[order.status]}</Badge>
                    </div>
                  </CardHeader>
                  <CardContent className="space-y-3 p-3 pt-0 sm:p-6 sm:pt-0">
                    <div className="grid grid-cols-1 xs:grid-cols-2 sm:grid-cols-2 gap-2 sm:gap-4 text-sm">
                      <div className="flex items-center gap-2 min-w-0">
                        <Clock className="h-4 w-4 shrink-0 text-muted-foreground" />
                        <span className="truncate">{new Date(order.created_at).toLocaleDateString('ar-IQ')}</span>
                      </div>
                      <div className="flex items-center gap-2 min-w-0">
                        <Phone className="h-4 w-4 shrink-0 text-muted-foreground" />
                        <span className="truncate">{getCustomerName(order.customer_phone)}</span>
                      </div>
                    </div>
                    
                    <div className="space-y-1.5 text-sm break-words">
                      <p><strong>النوع:</strong> {order.type}</p>
                      <p><strong>الكمية:</strong> {order.quantity}</p>
                      <p><strong>السعر:</strong> {order.total_price} د.ع</p>
                      <p className="break-words"><strong>العنوان:</strong> {order.address}</p>
                      {order.notes && <p><strong>ملاحظات:</strong> {order.notes}</p>}
                    </div>

                    <div className="flex flex-col sm:flex-row gap-2 pt-2">
                      <Button
                        onClick={() => handleOrderAction(order.id, 'accept')}
                        className="flex-1 h-12 text-sm"
                        disabled={lostOrders[order.id] || claimingId === order.id}
                      >
                        {lostOrders[order.id]
                          ? (lostByName[order.id] ? `تم قبوله من السائق ${lostByName[order.id]}` : 'تم قبوله من سائق آخر')
                          : claimingId === order.id
                            ? 'جاري القبول...'
                            : 'قبول الطلب'}
                      </Button>
                      <Button
                        variant="outline"
                        onClick={() => handleOrderAction(order.id, 'reject')}
                        className="flex-1 h-12 text-sm"
                        disabled={lostOrders[order.id] || claimingId === order.id}
                      >
                        رفض الطلب
                      </Button>
                    </div>
                  </CardContent>
                </Card>
              ))
            }
            {orders.filter(order => ['preparing', 'ready_for_delivery', 'in_transit'].includes(order.status) && order.driver_id == null).length === 0 && (
              <Card>
                <CardContent className="text-center py-8">
                  <Archive className="h-12 w-12 text-muted-foreground mx-auto mb-4" />
                  <p className="text-muted-foreground">لا توجد طلبات متاحة حالياً</p>
                </CardContent>
              </Card>
            )}
          </TabsContent>

          {/* Active Orders */}
          <TabsContent value="active" className="space-y-4 mt-4">
            {orders
              .filter(order => order.driver_id != null && order.status === 'in_transit')
              .map(order => (
                <Card key={order.id} className="border-l-4 border-l-primary overflow-hidden">
                  <CardHeader className="p-3 pb-2 sm:p-6 sm:pb-3">
                    <div className="flex justify-between items-start gap-2">
                      <CardTitle className="text-base sm:text-lg truncate">طلب رقم #{order.id}</CardTitle>
                      <Badge className="shrink-0 whitespace-nowrap text-[11px]">{STATUS_LABELS[order.status]}</Badge>
                    </div>
                  </CardHeader>
                  <CardContent className="space-y-3 p-3 pt-0 sm:p-6 sm:pt-0">
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 sm:gap-4 text-sm">
                      <div className="flex items-center gap-2 min-w-0">
                        <Clock className="h-4 w-4 shrink-0 text-muted-foreground" />
                        <span className="truncate">{new Date(order.created_at).toLocaleDateString('ar-IQ')}</span>
                      </div>
                      <div className="flex items-center gap-2 min-w-0">
                        <Phone className="h-4 w-4 shrink-0 text-muted-foreground" />
                        <span className="truncate">{getCustomerName(order.customer_phone)}</span>
                      </div>
                    </div>
                    
                    <div className="space-y-1.5 text-sm break-words">
                      <p><strong>النوع:</strong> {order.type}</p>
                      <p><strong>الكمية:</strong> {order.quantity}</p>
                      <p><strong>السعر:</strong> {order.total_price} د.ع</p>
                      <p className="break-words"><strong>العنوان:</strong> {order.address}</p>
                      {order.notes && <p><strong>ملاحظات:</strong> {order.notes}</p>}
                    </div>

                    <div className="flex flex-col gap-2 pt-2">
                      {/* زر الخريطة */}
                      <Button
                        onClick={() => {
                          setSelectedOrderForMap(order);
                          setShowMapModal(true);
                        }}
                        variant="outline"
                        className="w-full h-12 border-blue-600 text-blue-700 hover:bg-blue-50"
                      >
                        <Navigation className="h-4 w-4 ml-2" />
                        عرض الخريطة والتوجه للعميل
                      </Button>
                      
                      <div className="flex gap-2">
                        {order.status === 'in_transit' && (
                          <Button
                            onClick={() => handleOrderAction(order.id, 'deliver')}
                            className="flex-1 h-12 bg-green-600 hover:bg-green-700"
                          >
                            <CheckCircle className="h-4 w-4 ml-2" />
                            تأكيد التسليم
                          </Button>
                        )}
                      </div>
                    </div>
                  </CardContent>
                </Card>
              ))
            }
            {orders.filter(order => order.driver_id != null && order.status === 'in_transit').length === 0 && (
              <Card>
                <CardContent className="text-center py-8">
                  <Archive className="h-12 w-12 text-muted-foreground mx-auto mb-4" />
                  <p className="text-muted-foreground">لا توجد طلبات نشطة حالياً</p>
                </CardContent>
              </Card>
            )}
          </TabsContent>

          {/* Completed Orders */}
          <TabsContent value="completed" className="space-y-4 mt-4">
            {orders
              .filter(order => ['delivered', 'received', 'rejected'].includes(order.status))
              .map(order => (
                <Card key={order.id} className="opacity-75 overflow-hidden">
                  <CardHeader className="p-3 pb-2 sm:p-6 sm:pb-3">
                    <div className="flex justify-between items-start gap-2">
                      <CardTitle className="text-base sm:text-lg truncate">طلب رقم #{order.id}</CardTitle>
                      <Badge className="shrink-0 whitespace-nowrap text-[11px]" variant={order.status === 'delivered' ? 'default' : 'destructive'}>
                        {STATUS_LABELS[order.status]}
                      </Badge>
                    </div>
                  </CardHeader>
                  <CardContent className="space-y-3 p-3 pt-0 sm:p-6 sm:pt-0">
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 sm:gap-4 text-sm">
                      <div className="flex items-center gap-2 min-w-0">
                        <Clock className="h-4 w-4 shrink-0 text-muted-foreground" />
                        <span className="truncate">{new Date(order.created_at).toLocaleDateString('ar-IQ')}</span>
                      </div>
                      <div className="flex items-center gap-2 min-w-0">
                        <Phone className="h-4 w-4 shrink-0 text-muted-foreground" />
                        <span className="truncate">{getCustomerName(order.customer_phone)}</span>
                      </div>
                    </div>
                    
                    <div className="space-y-1.5 text-sm break-words">
                      <p><strong>النوع:</strong> {order.type}</p>
                      <p><strong>الكمية:</strong> {order.quantity}</p>
                      <p><strong>السعر:</strong> {order.total_price} د.ع</p>
                      <p className="break-words"><strong>العنوان:</strong> {order.address}</p>
                      {order.notes && <p><strong>ملاحظات:</strong> {order.notes}</p>}
                      {order.delivered_at && (
                        <p><strong>تاريخ التسليم:</strong> {new Date(order.delivered_at).toLocaleString('ar-IQ')}</p>
                      )}
                    </div>
                  </CardContent>
                </Card>
              ))
            }
            {orders.filter(order => ['delivered', 'rejected'].includes(order.status)).length === 0 && (
              <Card>
                <CardContent className="text-center py-8">
                  <Archive className="h-12 w-12 text-muted-foreground mx-auto mb-4" />
                  <p className="text-muted-foreground">لا توجد طلبات مكتملة</p>
                </CardContent>
              </Card>
            )}
          </TabsContent>
        </Tabs>

        {/* Code Verification Modal */}
        <Dialog open={showCodeModal} onOpenChange={(open) => {
          if (!open) {
            setShowCodeModal(false);
            setCodeInput('');
            setCodeError('');
          }
        }}>
          <DialogContent className="sm:max-w-md">
            <DialogHeader>
              <DialogTitle className="flex items-center gap-2">
                <Key className="h-5 w-5 text-primary" />
                تأكيد التسليم - طلب #{completingOrderId}
              </DialogTitle>
              <DialogDescription>
                تم إرسال رمز تأكيد مكون من 4 أرقام إلى الزبون عبر الإشعارات. اطلب الرمز من الزبون وأدخله هنا.
              </DialogDescription>
            </DialogHeader>
            <div className="space-y-4 mt-2">
              <div className="p-3 bg-amber-50 rounded-lg border border-amber-200 text-center">
                <p className="text-sm text-amber-700 font-medium">اطلب من الزبون فتح الإشعارات في التطبيق</p>
                <p className="text-xs text-amber-600 mt-1">الرمز موجود في إشعارات الزبون</p>
              </div>
              <div>
                <label className="text-sm font-medium text-foreground mb-2 block">أدخل رمز التأكيد:</label>
                <Input
                  type="text"
                  inputMode="numeric"
                  maxLength={4}
                  placeholder="_ _ _ _"
                  value={codeInput}
                  onChange={(e) => {
                    setCodeInput(e.target.value.replace(/\D/g, '').slice(0, 4));
                    setCodeError('');
                  }}
                  className="text-center text-2xl font-bold tracking-[0.5em] h-14"
                  dir="ltr"
                />
                {codeError && (
                  <p className="text-sm text-destructive mt-2 text-center">{codeError}</p>
                )}
              </div>
              <div className="flex gap-2">
                <Button
                  variant="outline"
                  onClick={() => {
                    setShowCodeModal(false);
                    setCodeInput('');
                    setCodeError('');
                  }}
                  className="flex-1"
                >
                  إلغاء
                </Button>
                <Button
                  onClick={handleVerifyCode}
                  disabled={codeInput.length !== 4 || isVerifyingCode}
                  className="flex-1 bg-green-600 hover:bg-green-700"
                >
                  {isVerifyingCode ? (
                    <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white" />
                  ) : (
                    <>
                      <CheckCircle className="h-4 w-4 ml-2" />
                      تأكيد
                    </>
                  )}
                </Button>
              </div>
            </div>
          </DialogContent>
        </Dialog>

        {/* Map Modal للسائق */}
        {selectedOrderForMap && (() => {
          // Extract GPS coordinates from address - multiple formats support
          // Format 1: "GPS: lat, lng" or "GPS lat, lng"
          // Format 2: "إحداثيات للسائق: GPS ... lat, lng" at end of address
          // Format 3: Just coordinates "lat, lng" at end
          let lat: number | null = null;
          let lng: number | null = null;
          
          const address = selectedOrderForMap.address || '';
          
          // Try format: coordinates at end like "36.855541, 42.842285"
          const endCoordsMatch = address.match(/([-]?\d+\.?\d*),\s*([-]?\d+\.?\d*)\s*$/);
          if (endCoordsMatch) {
            const coord1 = parseFloat(endCoordsMatch[1]);
            const coord2 = parseFloat(endCoordsMatch[2]);
            // Determine which is lat and which is lng based on typical Iraq coordinates
            // Iraq: lat ~29-37, lng ~38-48
            if (coord1 >= 29 && coord1 <= 42 && coord2 >= 38 && coord2 <= 50) {
              lat = coord1;
              lng = coord2;
            } else if (coord2 >= 29 && coord2 <= 42 && coord1 >= 38 && coord1 <= 50) {
              lat = coord2;
              lng = coord1;
            }
          }
          
          // Try format: "GPS: lat, lng" or "GPS lat, lng"
          if (!lat || !lng) {
            const gpsMatch = address.match(/GPS[:\s]+([-]?\d+\.?\d*)[,\s]+([-]?\d+\.?\d*)/i);
            if (gpsMatch) {
              lat = parseFloat(gpsMatch[1]);
              lng = parseFloat(gpsMatch[2]);
            }
          }
          
          // Default to Baghdad if no coordinates found
          const customerLocation = (lat && lng) 
            ? { lat, lng, address }
            : { lat: 33.3152, lng: 44.3661, address };
          
          console.log('Extracted coordinates:', { lat, lng, originalAddress: address });
          
          return (
            <DriverMapModal
              isOpen={showMapModal}
              onClose={() => {
                setShowMapModal(false);
                setSelectedOrderForMap(null);
              }}
              customerLocation={customerLocation}
              customerName={getCustomerName(selectedOrderForMap.customer_phone)}
              customerPhone={selectedOrderForMap.customer_phone}
              orderInfo={{
                id: selectedOrderForMap.id,
                type: selectedOrderForMap.type,
                quantity: selectedOrderForMap.quantity,
                address: selectedOrderForMap.address,
                totalPrice: selectedOrderForMap.total_price
              }}
            />
          );
        })()}
      </div>
    </div>
  );
};

export default DriverApp;
