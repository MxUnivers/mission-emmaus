import BlockDetails from '../../components/BlockDetails';
import Pagination from '../../components/Pagination';
import { useState } from 'react';
import RegistrationModal from '../../components/RegistrationModal';
import PageExtras from '../../components/PageExtras';
import PageActions from '../../components/PageActions';
import { useNavigate } from 'react-router-dom';
import { useTranslation } from '../../hooks/useTranslation.jsx';
import { useApiData } from '../../hooks/useApiData.jsx';
import { mapCommunity } from '../../lib/mapDbData';

function Communities() {
  const [page,setPage]=useState(1);
  const [registration,setRegistration]=useState(null);
  const { t, blocks } = useTranslation();
  const navigate = useNavigate();
  const { data: dbCommunities, total, loading } = useApiData('communities', { orderBy: 'name', ascending: true , page, limit:12});
  const communities = dbCommunities.map(mapCommunity);

  const handleNav = (path) => {
    navigate(path);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  return (
    <div>
      {/* Hero */}
      <section className="relative min-h-[320px] md:min-h-[420px] py-10 flex items-center justify-center overflow-hidden">
        <img
          src={blocks['communities.hero']?.image || "https://readdy.ai/api/search-image?query=Diverse%20group%20of%20people%20in%20a%20modern%20church%20community%20gathering%2C%20warm%20golden%20lighting%2C%20smiling%20faces%2C%20fellowship%20and%20friendship%2C%20casual%20elegant%20attire%2C%20amber%20and%20warm%20tones%2C%20professional%20photography%2C%20shallow%20depth%20of%20field&width=1400&height=500&seq=communities-hero-1&orientation=landscape"}
          alt="Communautés"
          className="absolute inset-0 w-full h-full object-cover"
        />
        <div className="absolute inset-0 bg-gradient-to-b from-black/40 via-black/30 to-black/40"></div>
        <div className="relative z-10 text-center text-white px-4">
          <h1
            className="text-3xl md:text-4xl lg:text-5xl font-bold mb-4"
            style={{ fontFamily: 'Playfair Display, serif' }}
          >
            {blocks['communities.hero']?.title ?? t('sections.communities')}
          </h1>
          <p className="text-white/80 text-sm md:text-base max-w-2xl mx-auto">
            {blocks['communities.hero']?.subtitle ?? t('communities.subtitle')}
          </p>
            <PageActions block={blocks['communities.hero']} dark/>
        </div>
      </section><div className="max-w-5xl mx-auto px-5"><BlockDetails block={blocks['communities.hero']} omit={['title','subtitle','image']}/></div>

      {/* Intro */}
      <section className="py-10 md:py-14 bg-white">
        <div className="w-full px-4 md:px-6 lg:px-8">
          <div className="max-w-3xl mx-auto text-center">
            <p className="text-gray-600 text-sm md:text-base leading-relaxed">
              {t('communities.intro')}
            </p>
            <BlockDetails block={blocks['communities.intro']} omit={['content']}/>
                <PageActions block={blocks['communities.intro']}/>
          </div>
        </div>
      </section>

      {/* Communities Grid */}
      <section className="py-10 md:py-14 bg-[#FAF8F5]">
        <div className="w-full px-4 md:px-6 lg:px-8">
          <div className="max-w-6xl mx-auto">
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5 md:gap-6">
              {communities.map((community) => (
                <div
                  key={community.id}
                  className="group bg-white rounded-xl overflow-hidden border border-gray-100 hover:shadow-lg transition-all"
                >
                  <div className="h-48 overflow-hidden">
                    <img
                      src={community.image}
                      alt={community.name}
                      className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                    />
                  </div>
                  <div className="p-5 md:p-6">
                    <h3 className="font-semibold text-gray-900 mb-2 text-base">
                      {community.name}
                    </h3>
                    <p className="text-gray-500 text-xs leading-relaxed mb-4">
                      {community.description}
                    </p>
                    <div className="space-y-2 border-t border-gray-100 pt-4">
                      <div className="flex items-center gap-2 text-gray-600 text-xs">
                        <i className="ri-user-line text-amber-500"></i>
                        <span>{t('common.leader')}: <strong>{community.leader}</strong></span>
                      </div>
                      <div className="flex items-center gap-2 text-gray-600 text-xs">
                        <i className="ri-calendar-line text-amber-500"></i>
                        <span>{community.day} • {community.time}</span>
                      </div>
                    </div>
                    <div className="flex flex-wrap gap-3 mt-3">{Object.entries(community.socialLinks || {}).filter(([,url])=>typeof url==='string' && /^https?:\/\//i.test(url)).map(([name,url])=><a key={name} href={url} target="_blank" rel="noopener noreferrer" className="text-xs underline">{name}</a>)}</div>
                    {community.registrationEnabled!==false && <button
                      onClick={() => setRegistration(community)}
                      className="mt-4 w-full py-2.5 bg-amber-50 hover:bg-amber-100 text-amber-700 rounded-lg text-sm font-medium transition-colors"
                    >
                      {t('common.join')}
                    </button>}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* CTA */}
      <section className="py-12 md:py-16 bg-[#2D5F3F]">
        <div className="w-full px-4 md:px-6 lg:px-8 text-center">
          <h2
            className="text-2xl md:text-3xl font-bold text-white mb-4"
            style={{ fontFamily: 'Playfair Display, serif' }}
          >
            {blocks['communities.cta']?.title ?? t('communities.notFound')}
          </h2>
          <p className="text-white/80 text-sm md:text-base max-w-xl mx-auto mb-8">
            {blocks['communities.cta']?.content ?? t('communities.notFoundDesc')}
          </p>
          <BlockDetails block={blocks['communities.cta']} omit={['title','content']}/>
                <PageActions block={blocks['communities.cta']} dark fallback={[{label:t('common.contactUs'),url:'/contact'}]}/>
        </div>
      </section>
      <Pagination page={page} setPage={setPage} total={total} loading={loading}/>
      <PageExtras page="communities" />
      {registration && <RegistrationModal type="community" item={registration} onClose={()=>setRegistration(null)}/>}
    </div>
  );
}

export default Communities;
