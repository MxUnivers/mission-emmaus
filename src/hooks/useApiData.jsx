import { useTranslation, useContentRevision } from './useTranslation';
import { useState, useEffect } from 'react';
import { dataClient } from '../lib/dataClient';

export function useApiData(table, options = {}) {
  const { lang } = useTranslation();
  const revision=useContentRevision(table==='gallery_folders'?'gallery':table);
  const [data, setData] = useState([]);
  const [total,setTotal]=useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const { orderBy = 'created_at', ascending = false, limit = null, page = 1, period = null, select = '*' } = options;

  useEffect(() => {
    let live=true;
    const fetchData = async () => {
      setLoading(true);
      try {
        let query = dataClient.from(table).locale(lang).select(select).order(orderBy, { ascending }).eq('published',true);
        query.page(page);
        if(period) query.eq(period,true);
        if (limit) query = query.limit(limit);
        const { data: result, error: err, count } = await query;
        if (err) throw err;
        if(live){setData(result || []);setTotal(count || 0);setError(null);}
      } catch (e) {
        if(live){setError(e.message);setData([]);setTotal(0);}
      } finally {
        if(live)setLoading(false);
      }
    };

    fetchData();
    return ()=>{live=false;};
  }, [table, orderBy, ascending, limit, page, period, select, lang, revision]);

  return { data, loading, error, total };
}

export default useApiData;
