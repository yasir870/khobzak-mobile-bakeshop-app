import { useEffect, useState, useRef } from 'react';
import CustomerDashboard from './CustomerDashboard';
import BakeriesListPage from './BakeriesListPage';
import { useAuth } from '@/context/AuthContext';
import { useToast } from '@/hooks/use-toast';

interface CustomerAppProps {
  onLogout: () => void;
}

const CustomerApp = ({ onLogout }: CustomerAppProps) => {
  const [isLoading, setIsLoading] = useState(true);
  const [selectedBakeryId, setSelectedBakeryId] = useState<number | null>(null);
  const { toast } = useToast();
  const { user, session, getUserType, isLoading: authLoading } = useAuth();
  const activeUser = user ?? session?.user ?? null;

  const logoutTriggered = useRef(false);

  useEffect(() => {
    const initializeCustomer = async () => {
      if (authLoading) return;

      if (!activeUser && session) {
        return;
      }
      
      if (!activeUser && !session) {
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
      if (userType !== 'customer') {
        toast({
          title: 'غير مخول',
          description: 'هذا التطبيق مخصص للعملاء فقط.',
          variant: 'destructive',
        });
        setTimeout(() => onLogout(), 2000);
        return;
      }

      setIsLoading(false);
    };

    initializeCustomer();
  }, [activeUser, session, authLoading, getUserType, onLogout, toast]);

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

  return (
    <>
      {selectedBakeryId ? (
        <CustomerDashboard 
          onLogout={onLogout} 
          onBack={() => setSelectedBakeryId(null)}
          bakeryId={selectedBakeryId}
        />
      ) : (
        <BakeriesListPage onSelectBakery={(id) => setSelectedBakeryId(id)} onLogout={onLogout} />
      )}
    </>
  );
};

export default CustomerApp;
