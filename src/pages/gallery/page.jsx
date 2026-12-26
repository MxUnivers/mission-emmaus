import HeroBackground from '../../components/HeroBackground';
import BlockDetails from '../../components/BlockDetails';
import { useState } from 'react';
import Pagination from '../../components/Pagination';
import PageExtras from '../../components/PageExtras';
import PageActions from '../../components/PageActions';
import { useNavigate } from 'react-router-dom';
import { useTranslation } from '../../hooks/useTranslation.jsx';
import { useApiData } from '../../hooks/useApiData.jsx';
import { mapGalleryFolder } from '../../lib/mapDbData';

function Gallery() {
  const [page,setPage]=useState(1);
  const { t, blocks } = useTranslation();
  const navigate = useNavigate();
  const { data: dbFolders, total, loading } = useApiData('gallery_folders', { orderBy: 'order', ascending: true , page, limit:12});
  const folders = dbFolders.map(mapGalleryFolder);

  const handleNav = (path) => {
    navigate(path);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  return (
    <div>
      {/* Hero */}
      <section className="relative min-h-[320px] md:min-h-[420px] py-10 flex items-center justify-center overflow-hidden">
        <HeroBackground src={blocks['gallery.hero']?.image} alt={blocks['gallery.hero']?.imageAlt || ''}/>
        <div className="absolute inset-0 bg-gradient-to-b from-black/40 via-black/30 to-black/40"></div>
        <div className="relative z-10 text-center text-white px-4">
          <h1
            className="text-3xl md:text-4xl lg:text-5xl font-bold mb-4"
            style={{ fontFamily: 'Playfair Display, serif' }}
          >
            {blocks['gallery.hero']?.title ?? t('sections.gallery')}
          </h1>
          <p className="text-white/80 text-sm md:text-base max-w-2xl mx-auto">
            {blocks['gallery.hero']?.subtitle ?? t('gallery.subtitle')}
          </p>
            <PageActions block={blocks['gallery.hero']} dark/>
        </div>
      </section><div className="max-w-5xl mx-auto px-5"><BlockDetails block={blocks['gallery.hero']} omit={['title','subtitle','image']}/></div>

      {/* Folders Grid */}
      <section className="py-10 md:py-14 bg-white">
        <div className="w-full px-4 md:px-6 lg:px-8">
          <div className="max-w-6xl mx-auto">
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5 md:gap-6">
              {folders.map((folder) => (
                <div
                  key={folder.id}
                  className="group relative rounded-xl overflow-hidden cursor-pointer aspect-[4/3] bg-gradient-to-br from-emerald-900 to-amber-700"
                  onClick={() => handleNav(`/gallery/${folder.id}`)}
                >
                  {folder.coverImage && <img
                    src={folder.coverImage}
                    alt={folder.name}
                    className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                  />}
                  <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-black/30 to-transparent"></div>
                  <div className="absolute bottom-0 left-0 right-0 p-5 md:p-6">
                    <h3 className="font-semibold text-white text-lg mb-1">
                      {folder.name}
                    </h3>
                    <p className="text-white/80 text-xs mb-2">
                      {folder.description}
                    </p>
                    <div className="flex items-center gap-2">
                      <i className="ri-image-line text-amber-400 text-sm"></i>
                      <span className="text-white/80 text-xs">
                        {folder.photoCount} {t('common.photos')}
                      </span>
                    </div>
                  </div>
                  <div className="absolute top-4 right-4 w-10 h-10 rounded-full bg-white/20 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity">
                    <i className="ri-arrow-right-line text-white"></i>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>
      <Pagination page={page} setPage={setPage} total={total} loading={loading}/>
      <PageExtras page="gallery" />
    </div>
  );
}

export default Gallery;
