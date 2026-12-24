export default function Pagination({page,setPage,total,loading}){
 const pages=Math.max(1,Math.ceil(total/12));
 if(pages<=1)return null;
 return <nav aria-label="Pagination" className="flex justify-center items-center gap-4 p-4">
 <button className="border px-3 py-2" disabled={page<=1 || loading} onClick={()=>setPage(page-1)}>Précédent</button>
 <span>{page}/{pages}</span><button className="border px-3 py-2" disabled={page>=pages || loading} onClick={()=>setPage(page+1)}>Suivant</button></nav>;
}
