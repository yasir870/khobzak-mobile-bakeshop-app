import { useEffect, useState } from 'react';
import { Star } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { Card, CardContent } from '@/components/ui/card';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/context/AuthContext';
import { useToast } from '@/hooks/use-toast';

interface Review {
  id: number;
  bakery_id: number;
  user_id: string;
  rating: number;
  comment: string | null;
  created_at: string;
}

const BakeryReviews = ({ bakeryId }: { bakeryId: number }) => {
  const { user } = useAuth();
  const { toast } = useToast();
  const [reviews, setReviews] = useState<Review[]>([]);
  const [myRating, setMyRating] = useState(0);
  const [myComment, setMyComment] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const load = async () => {
    const { data } = await supabase
      .from('bakery_reviews').select('*').eq('bakery_id', bakeryId)
      .order('created_at', { ascending: false });
    setReviews((data ?? []) as Review[]);
    const mine = (data ?? []).find((r: any) => r.user_id === user?.id);
    if (mine) { setMyRating(mine.rating); setMyComment(mine.comment ?? ''); }
  };

  useEffect(() => {
    load();
    const ch = supabase.channel(`reviews-${bakeryId}`)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'bakery_reviews', filter: `bakery_id=eq.${bakeryId}` }, load)
      .subscribe();
    return () => { supabase.removeChannel(ch); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [bakeryId, user?.id]);

  const avg = reviews.length ? (reviews.reduce((s, r) => s + r.rating, 0) / reviews.length).toFixed(1) : '—';

  const submit = async () => {
    if (!user) { toast({ title: 'سجل الدخول لإضافة تقييم', variant: 'destructive' }); return; }
    if (myRating < 1) { toast({ title: 'اختر عدد النجوم', variant: 'destructive' }); return; }
    setSubmitting(true);
    const { error } = await supabase.from('bakery_reviews').upsert(
      { bakery_id: bakeryId, user_id: user.id, rating: myRating, comment: myComment || null },
      { onConflict: 'bakery_id,user_id' }
    );
    setSubmitting(false);
    if (error) toast({ title: 'فشل الحفظ', description: error.message, variant: 'destructive' });
    else toast({ title: 'شكراً لتقييمك' });
  };

  return (
    <div className="mb-8 px-4" dir="rtl">
      <div className="flex items-center justify-between mb-3">
        <h3 className="text-base font-bold">التقييمات والتعليقات</h3>
        <div className="flex items-center gap-1">
          <Star className="h-4 w-4 fill-amber-400 text-amber-400" />
          <span className="font-bold">{avg}</span>
          <span className="text-xs text-muted-foreground">({reviews.length})</span>
        </div>
      </div>

      <Card className="mb-3">
        <CardContent className="p-3 space-y-2">
          <div className="flex items-center gap-1">
            {[1, 2, 3, 4, 5].map((n) => (
              <button key={n} onClick={() => setMyRating(n)} aria-label={`${n} نجوم`}>
                <Star className={`h-6 w-6 ${n <= myRating ? 'fill-amber-400 text-amber-400' : 'text-muted-foreground'}`} />
              </button>
            ))}
          </div>
          <Textarea value={myComment} onChange={(e) => setMyComment(e.target.value)} placeholder="اكتب تعليقاً قصيراً..." rows={2} />
          <Button onClick={submit} disabled={submitting} size="sm">إرسال التقييم</Button>
        </CardContent>
      </Card>

      <div className="space-y-2">
        {reviews.map((r) => (
          <Card key={r.id}><CardContent className="p-3">
            <div className="flex items-center gap-1 mb-1">
              {[1,2,3,4,5].map(n => (
                <Star key={n} className={`h-3.5 w-3.5 ${n <= r.rating ? 'fill-amber-400 text-amber-400' : 'text-muted-foreground'}`} />
              ))}
              <span className="text-[10px] text-muted-foreground mr-2">{new Date(r.created_at).toLocaleDateString('ar-IQ')}</span>
            </div>
            {r.comment && <p className="text-sm">{r.comment}</p>}
          </CardContent></Card>
        ))}
        {reviews.length === 0 && <p className="text-sm text-muted-foreground text-center py-4">لا توجد تقييمات بعد</p>}
      </div>
    </div>
  );
};

export default BakeryReviews;