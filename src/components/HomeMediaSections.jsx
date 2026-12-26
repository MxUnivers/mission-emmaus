import { Fragment } from 'react';

export default function HomeMediaSections({ order, events, videos, galleryFolders, t, handleNav, formatDate }) {
  const content={ events:events.length, videos:videos.length, gallery:galleryFolders.length };
  const sections={
    events: (<section id="evenements" className="py-10 md:py-14 bg-[#FAF8F5]">
        <div className="w-full px-4 md:px-6 lg:px-8">
          <div className="flex justify-between items-center mb-8 md:mb-10">
            <div>
              <h2
                className="text-2xl md:text-3xl font-bold text-gray-900 mb-2"
                style={{ fontFamily: 'Playfair Display, serif' }}
              >
                {t('sections.events')}
              </h2>
              <div className="w-16 h-1 bg-amber-500 rounded-full"></div>
            </div>
            <button
              onClick={() => handleNav('/events')}
              className="text-amber-600 hover:text-amber-700 font-medium text-sm flex items-center gap-2 transition-colors"
            >
              {t('common.viewAll')}
              <i className="ri-arrow-right-line"></i>
            </button>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5 md:gap-6">
            {events.map((event) => (
              <div
                key={event.id}
                className="group bg-white rounded-xl overflow-hidden border border-gray-100 hover:shadow-md transition-all cursor-pointer"
                onClick={() => handleNav(`/events/${event.id}`)}
              >
                <div className="relative h-48 md:h-56 overflow-hidden bg-gradient-to-br from-emerald-900 to-amber-700">
                  {event.image && <img
                    src={event.image}
                    alt={event.title}
                    className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                  />}
                  <div className="absolute top-4 left-4 bg-amber-500 text-white px-3 py-1 rounded-full text-xs font-medium">
                    {formatDate(event.date)}
                  </div>
                </div>
                <div className="p-5">
                  <h3 className="font-semibold text-gray-900 mb-2 text-sm md:text-base">
                    {event.title}
                  </h3>
                  <div className="flex items-center gap-2 text-gray-500 text-xs mb-3">
                    <i className="ri-time-line"></i>
                    <span>{event.startTime} - {event.endTime}</span>
                  </div>
                  <div className="flex items-center gap-2 text-gray-500 text-xs mb-3">
                    <i className="ri-map-pin-line"></i>
                    <span>{event.location}</span>
                  </div>
                  <p className="text-gray-500 text-xs leading-relaxed line-clamp-2">
                    {event.description}
                  </p>
                  <div className="mt-4 pt-3 border-t border-gray-100">
                    <span className="text-amber-600 text-xs font-medium flex items-center gap-1 group-hover:gap-2 transition-all">
                      {t('common.discover')}
                      <i className="ri-arrow-right-line"></i>
                    </span>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>),
    videos: (<section id="videos" className="py-10 md:py-14 bg-white">
        <div className="w-full px-4 md:px-6 lg:px-8">
          <div className="flex justify-between items-center mb-8 md:mb-10">
            <div>
              <h2
                className="text-2xl md:text-3xl font-bold text-gray-900 mb-2"
                style={{ fontFamily: 'Playfair Display, serif' }}
              >
                {t('sections.videos')}
              </h2>
              <div className="w-16 h-1 bg-amber-500 rounded-full"></div>
            </div>
            <button
              onClick={() => handleNav('/videos')}
              className="text-amber-600 hover:text-amber-700 font-medium text-sm flex items-center gap-2 transition-colors"
            >
              {t('common.viewAll')}
              <i className="ri-arrow-right-line"></i>
            </button>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5 md:gap-6">
            {videos.map((video) => (
              <div
                key={video.id}
                className="group bg-white rounded-xl overflow-hidden border border-gray-100 hover:shadow-md transition-all cursor-pointer"
                onClick={() => handleNav(`/videos?video=${encodeURIComponent(video.id)}`)}
              >
                <div className="relative h-48 bg-gray-100 flex items-center justify-center overflow-hidden">
                  {video.thumbnail && <img src={video.thumbnail} alt="" className="absolute inset-0 w-full h-full object-cover group-hover:scale-105 transition-transform duration-500" />}
                  <div className="relative w-14 h-14 rounded-full bg-amber-500/90 flex items-center justify-center group-hover:scale-110 transition-transform">
                    <i className="ri-play-fill text-white text-2xl"></i>
                  </div>
                  <div className="absolute bottom-3 right-3 bg-black/70 text-white px-2 py-1 rounded text-xs font-medium">
                    {video.category}
                  </div>
                </div>
                <div className="p-5">
                  <h3 className="font-semibold text-gray-900 mb-2 text-sm md:text-base">
                    {video.title}
                  </h3>
                  <p className="text-gray-500 text-xs leading-relaxed line-clamp-2 mb-3">
                    {video.description}
                  </p>
                  <div className="flex items-center gap-2 text-gray-400 text-xs">
                    <i className="ri-calendar-line"></i>
                    <span>{formatDate(video.date)}</span>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>),
    gallery: (<section id="galerie" className="py-10 md:py-14 bg-[#FAF8F5]">
        <div className="w-full px-4 md:px-6 lg:px-8">
          <div className="flex justify-between items-center mb-8 md:mb-10">
            <div>
              <h2
                className="text-2xl md:text-3xl font-bold text-gray-900 mb-2"
                style={{ fontFamily: 'Playfair Display, serif' }}
              >
                {t('sections.gallery')}
              </h2>
              <div className="w-16 h-1 bg-amber-500 rounded-full"></div>
            </div>
            <button
              onClick={() => handleNav('/gallery')}
              className="text-amber-600 hover:text-amber-700 font-medium text-sm flex items-center gap-2 transition-colors"
            >
              {t('common.viewAll')}
              <i className="ri-arrow-right-line"></i>
            </button>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3 md:gap-4">
            {galleryFolders.map((folder) => (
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
                <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-black/20 to-transparent"></div>
                <div className="absolute bottom-0 left-0 right-0 p-3 md:p-4">
                  <h3 className="font-semibold text-white text-sm mb-1">
                    {folder.name}
                  </h3>
                  <div className="flex items-center gap-2">
                    <span className="text-white/80 text-xs">
                      {folder.photoCount} {t('common.photos')}
                    </span>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>)
  };
  return order.filter(key=>content[key]>0).map(key=><Fragment key={key}>{sections[key]}</Fragment>);
}

