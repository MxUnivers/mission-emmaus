import { lazy, Suspense } from 'react';
const ReactPlayer=lazy(()=>import('react-player'));
export default function VideoPlayer(props){
 return <Suspense fallback={<div className="text-white p-4">Chargement de la vidéo…</div>}><ReactPlayer {...props}/></Suspense>;
}
