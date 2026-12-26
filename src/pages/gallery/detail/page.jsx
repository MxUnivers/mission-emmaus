import { useNavigate, useParams } from 'react-router-dom';
import { useState, useEffect } from 'react';
import { useTranslation, useContentRevision } from '../../../hooks/useTranslation.jsx';
import ContentComments from '../../../components/ContentComments';
import PhotoViewer from '../../../components/PhotoViewer';
import { apiFetch } from '../../../lib/api';
import { mapGalleryFolder } from '../../../lib/mapDbData';

function GalleryDetail() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { t, lang } = useTranslation();
  const revision=useContentRevision('gallery');
  const [previewIndex, setPreviewIndex] = useState(null);
  const [folder, setFolder] = useState(null);
  const [images, setImages] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let live=true;
    const fetchGallery=async()=>{
      try{
        const data=await apiFetch('/api/gallery/folders/'+encodeURIComponent(id),{lang,anonymous:true});
        if(!live)return;
        setFolder(mapGalleryFolder(data));
        setImages(data.images || []);
        setPreviewIndex(i=>i!==null && i>=(data.images || []).length?null:i);
      }catch{if(live){setFolder(null);setImages([]);setPreviewIndex(null);}}finally{if(live)setLoading(false);}
    };
    fetchGallery();
    return()=>{live=false;};
  }, [id,lang,revision]);

  if (loading) {
    return (
      <div className="min-h-[60vh] flex items-center justify-center">
        <p className="text-gray-500 text-sm">{t('common.loading')}</p>
      </div>
    );
  }

  if (!folder) {
    return (
      <div className="min-h-[60vh] flex items-center justify-center">
        <div className="text-center">
          <h2 className="text-2xl font-bold text-gray-900 mb-2">{t('gallery.folderNotFound')}</h2>
          <button
            onClick={() => navigate('/gallery')}
            className="mt-4 px-6 py-3 bg-amber-500 text-white rounded-full font-medium"
          >
            {t('gallery.backToGallery')}
          </button>
        </div>
      </div>
    );
  }

  return (
    <div>
      {/* Header */}
      <section className="bg-white pt-6 pb-4 border-b border-gray-100">
        <div className="w-full px-4 md:px-6 lg:px-8">
          <button
            onClick={() => navigate('/gallery')}
            className="mb-4 flex items-center gap-2 text-gray-600 hover:text-gray-900 text-sm transition-colors"
          >
            <i className="ri-arrow-left-line"></i>
            {t('gallery.backToGallery')}
          </button>
          <h1
            className="text-2xl md:text-3xl font-bold text-gray-900 mb-2"
            style={{ fontFamily: 'Playfair Display, serif' }}
          >
            {folder.name}
          </h1>
          <p className="text-gray-500 text-sm">
            {folder.description} • {images.length} {t('common.photos')}
          </p>
        </div>
      </section>

      {/* Gallery Grid */}
      <section className="py-8 md:py-12 bg-white">
        <div className="w-full px-4 md:px-6 lg:px-8">
          <div className="max-w-6xl mx-auto">
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3 md:gap-4">
              {images.map((img, index) => (
                <button
                  type="button"
                  key={img._id || index}
                  aria-label={`${folder.name} ${index+1}`}
                  className="group relative rounded-xl overflow-hidden cursor-pointer aspect-[4/3]"
                  onClick={() => setPreviewIndex(index)}
                >
                  <img
                    src={img.imageUrl}
                    alt={img.caption || `${folder.name} ${index + 1}`}
                    className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                  />
                  <div className="absolute inset-0 bg-black/0 group-hover:bg-black/30 transition-colors flex items-center justify-center">
                    <i className="ri-zoom-in-line text-white text-2xl opacity-0 group-hover:opacity-100 transition-opacity"></i>
                  </div>
                </button>
              ))}
            </div>
            {images.length === 0 && (
              <div className="text-center py-16">
                <i className="ri-image-line text-4xl text-gray-300 mb-4"></i>
                <p className="text-gray-500 text-sm">{t('common.noPhotos')}</p>
              </div>
            )}
          </div>
        </div>
      </section>

      <ContentComments type="gallery" id={id} key={id}/>

      {previewIndex!==null && <PhotoViewer photos={images} index={previewIndex} title={folder.name}
        onChange={setPreviewIndex} onClose={()=>setPreviewIndex(null)} />}
    </div>
  );
}

export default GalleryDetail;
