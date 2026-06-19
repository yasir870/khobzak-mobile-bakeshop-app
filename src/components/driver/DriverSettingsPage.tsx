import { useEffect, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { ArrowRight, Upload, Save, Lock, User as UserIcon } from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';
import { useToast } from '@/hooks/use-toast';
import { useAuth } from '@/context/AuthContext';

interface Props { onBack: () => void; }

const DriverSettingsPage = ({ onBack }: Props) => {
  const { user, session } = useAuth();
  const activeUser = user ?? session?.user ?? null;
  const { toast } = useToast();
  const [driverId, setDriverId] = useState<number | null>(null);
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [avatarUrl, setAvatarUrl] = useState<string | null>(null);
  const [password, setPassword] = useState('');
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);

  useEffect(() => {
    if (!activeUser) return;
    (async () => {
      const { data: id } = await supabase.rpc('get_driver_id_from_auth');
      if (!id) return;
      setDriverId(Number(id));
      const { data } = await supabase.from('drivers').select('name,phone,avatar_url').eq('id', id).maybeSingle();
      if (data) { setName(data.name || ''); setPhone(data.phone || ''); setAvatarUrl(data.avatar_url ?? null); }
    })();
  }, [activeUser]);

  const uploadAvatar = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]; if (!file || !driverId) return;
    setUploading(true);
    try {
      const ext = file.name.split('.').pop();
      const path = `drivers/${driverId}/avatar-${Date.now()}.${ext}`;
      const { error } = await supabase.storage.from('photos').upload(path, file, { upsert: true });
      if (error) throw error;
      const { data } = supabase.storage.from('photos').getPublicUrl(path);
      const { error: upErr } = await supabase.from('drivers').update({ avatar_url: data.publicUrl }).eq('id', driverId);
      if (upErr) throw upErr;
      setAvatarUrl(data.publicUrl);
      toast({ title: 'تم تحديث الصورة' });
    } catch (err: any) {
      toast({ title: 'فشل رفع الصورة', description: err.message, variant: 'destructive' });
    } finally { setUploading(false); }
  };

  const saveProfile = async () => {
    if (!driverId) return;
    setSaving(true);
    try {
      const { error } = await supabase.from('drivers').update({ name, phone }).eq('id', driverId);
      if (error) throw error;
      toast({ title: 'تم حفظ البيانات' });
    } catch (err: any) {
      toast({ title: 'فشل الحفظ', description: err.message, variant: 'destructive' });
    } finally { setSaving(false); }
  };

  const changePassword = async () => {
    if (!password || password.length < 6) {
      toast({ title: 'كلمة المرور قصيرة', description: '6 أحرف على الأقل', variant: 'destructive' });
      return;
    }
    const { error } = await supabase.auth.updateUser({ password });
    if (error) {
      toast({ title: 'فشل تغيير كلمة المرور', description: error.message, variant: 'destructive' });
    } else {
      setPassword('');
      toast({ title: 'تم تغيير كلمة المرور' });
    }
  };

  return (
    <div className="min-h-screen bg-background p-4" dir="rtl">
      <div className="max-w-2xl mx-auto space-y-4">
        <div className="flex items-center justify-between">
          <h1 className="text-2xl font-bold">الإعدادات</h1>
          <Button variant="outline" onClick={onBack}><ArrowRight className="ml-2 h-4 w-4" />رجوع</Button>
        </div>

        <Card>
          <CardHeader><CardTitle className="flex items-center gap-2"><UserIcon className="h-5 w-5" />الصورة الشخصية</CardTitle></CardHeader>
          <CardContent className="flex items-center gap-4">
            <div className="w-20 h-20 rounded-full overflow-hidden bg-muted flex items-center justify-center">
              {avatarUrl ? <img src={avatarUrl} className="w-full h-full object-cover" /> : <UserIcon className="h-10 w-10 text-muted-foreground" />}
            </div>
            <label>
              <Button asChild disabled={uploading}><span><Upload className="ml-2 h-4 w-4" />{uploading ? 'جاري الرفع...' : 'رفع صورة'}</span></Button>
              <input type="file" accept="image/*" hidden onChange={uploadAvatar} />
            </label>
          </CardContent>
        </Card>

        <Card>
          <CardHeader><CardTitle>بيانات الحساب</CardTitle></CardHeader>
          <CardContent className="space-y-3">
            <div><Label>الاسم</Label><Input value={name} onChange={(e) => setName(e.target.value)} /></div>
            <div><Label>رقم الهاتف</Label><Input value={phone} onChange={(e) => setPhone(e.target.value)} /></div>
            <Button onClick={saveProfile} disabled={saving}><Save className="ml-2 h-4 w-4" />{saving ? 'جاري الحفظ...' : 'حفظ التغييرات'}</Button>
          </CardContent>
        </Card>

        <Card>
          <CardHeader><CardTitle className="flex items-center gap-2"><Lock className="h-5 w-5" />تغيير كلمة المرور</CardTitle></CardHeader>
          <CardContent className="space-y-3">
            <Input type="password" placeholder="كلمة مرور جديدة" value={password} onChange={(e) => setPassword(e.target.value)} />
            <Button onClick={changePassword}>تغيير كلمة المرور</Button>
          </CardContent>
        </Card>
      </div>
    </div>
  );
};

export default DriverSettingsPage;