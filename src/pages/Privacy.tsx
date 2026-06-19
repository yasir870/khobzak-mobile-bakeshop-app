
import { useEffect, useState } from "react";
import { useTranslation } from "@/context/LanguageContext";
import { supabase } from "@/integrations/supabase/client";

const Privacy = () => {
  const { t } = useTranslation();
  const [page, setPage] = useState<{ title: string; content: string } | null>(null);

  useEffect(() => {
    supabase.from('app_pages').select('title,content').eq('slug', 'privacy').maybeSingle().then(({ data }) => {
      if (data) setPage({ title: data.title, content: data.content });
    });
  }, []);

  return (
    <div className="min-h-screen bg-gradient-to-br from-amber-50 to-orange-100 flex items-center justify-center px-4">
      <div className="bg-white rounded-xl shadow-lg max-w-lg w-full p-8 text-center space-y-4">
        <h1 className="text-3xl font-bold text-amber-800 mb-3">{page?.title ?? t('privacyTitle')}</h1>
        <p className="text-amber-700 leading-relaxed whitespace-pre-line">{page?.content ?? t('privacyText')}</p>
      </div>
    </div>
  );
};

export default Privacy;
