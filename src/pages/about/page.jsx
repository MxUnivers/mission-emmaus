import BlockDetails from '../../components/BlockDetails';
import SocialLinks from '../../components/SocialLinks';
import PageExtras from '../../components/PageExtras';
import PageActions from '../../components/PageActions';
import { useNavigate } from 'react-router-dom';
import { useTranslation } from '../../hooks/useTranslation.jsx';
import { siteSettings } from '../../config/settings';
import useActiveSection from '../../hooks/useActiveSection.jsx';

function About() {
  const { t, blocks } = useTranslation();
  const navigate = useNavigate();
  const faceToFace=blocks['about.face-to-face'];
  const valueIcons={love:'ri-heart-3-line',word:'ri-book-open-line',community:'ri-community-line',
    service:'ri-hand-heart-line',mission:'ri-earth-line',excellence:'ri-lightbulb-line'};
  const values=Object.values(blocks)
    .filter(b=>b.key.startsWith('about.values.'))
    .sort((a,b)=>(a.order || 0)-(b.order || 0))
    .map(b=>({block:b,icon:valueIcons[b.key.slice('about.values.'.length)] || 'ri-heart-3-line'}));

  const sectionIds = ['histoire', 'vision', 'valeurs', 'face-a-face', 'pasteur', 'objectifs'];
  const activeSection = useActiveSection(sectionIds);

  const anchorLinks = [
    { id: 'histoire', label: t('about.history'), icon: 'ri-history-line' },
    { id: 'vision', label: t('about.vision'), icon: 'ri-eye-line' },
    ...(values.length?[{id:'valeurs',label:t('about.values'),icon:'ri-heart-3-line'}]:[]),
    ...(faceToFace?[{id:'face-a-face',label:faceToFace.title || 'Face-à-face',icon:'ri-chat-3-line'}]:[]),
    { id: 'pasteur', label: t('about.pastor'), icon: 'ri-user-star-line' },
    { id: 'objectifs', label: t('about.goals'), icon: 'ri-flag-line' },
  ];

  const handleAnchorClick = (e, id) => {
    e.preventDefault();
    const element = document.getElementById(id);
    if (element) {
      const navHeight = 80;
      const elementPosition = element.getBoundingClientRect().top + window.scrollY;
      const offsetPosition = elementPosition - navHeight;
      window.scrollTo({
        top: offsetPosition,
        behavior: 'smooth',
      });
    }
  };

  const handleNav = (path) => {
    navigate(path);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const goalItems = blocks['about.goals']?.items;
  const fallbackGoals = t('about.goalsList');
  const goals = goalItems?.length ? goalItems : (Array.isArray(fallbackGoals) ? fallbackGoals : []);

  return (
    <div>
      {/* Hero */}
      <section className="relative min-h-[320px] md:min-h-[420px] py-10 flex items-center justify-center overflow-hidden">
        <img
          src={blocks['about.hero']?.image || "https://readdy.ai/api/search-image?query=Warm%20golden%20light%20streaming%20through%20stained%20glass%20windows%20in%20a%20modern%20church%20interior%2C%20people%20worshipping%20with%20raised%20hands%2C%20soft%20bokeh%2C%20spiritual%20atmosphere%2C%20amber%20and%20gold%20tones%2C%20wide%20angle%20shot%2C%20professional%20photography&width=1400&height=500&seq=about-hero-1&orientation=landscape"}
          alt="About Emmaus"
          className="absolute inset-0 w-full h-full object-cover"
        />
        <div className="absolute inset-0 bg-gradient-to-b from-black/40 via-black/30 to-black/40"></div>
        <div className="relative z-10 text-center text-white px-4">
          <h1
            className="text-3xl md:text-4xl lg:text-5xl font-bold mb-4"
            style={{ fontFamily: 'Playfair Display, serif' }}
          >
            {blocks['about.hero']?.title ?? t('about.title')}
          </h1>
          <p className="text-white/80 text-sm md:text-base max-w-2xl mx-auto">
            {blocks['about.hero']?.subtitle ?? t('about.subtitle')}
          </p>
            <PageActions block={blocks['about.hero']} dark/>
        </div>
      </section><div className="max-w-5xl mx-auto px-5"><BlockDetails block={blocks['about.hero']} omit={['title','subtitle','image']}/></div>

      {/* Anchor Navigation */}
      <div className="sticky top-16 md:top-20 z-40 bg-white/90 backdrop-blur-md border-b border-gray-100 shadow-sm">
        <div className="w-full px-4 md:px-6 lg:px-8">
          <nav className="flex items-center gap-1 py-2 overflow-x-auto scrollbar-hide">
            {anchorLinks.map((link) => (
              <a
                key={link.id}
                href={`#${link.id}`}
                onClick={(e) => handleAnchorClick(e, link.id)}
                className={`flex items-center gap-2 px-3 py-2 rounded-full text-xs md:text-sm font-medium whitespace-nowrap transition-all cursor-pointer ${
                  activeSection === link.id
                    ? 'bg-amber-500 text-white'
                    : 'text-gray-600 hover:bg-gray-100 hover:text-gray-900'
                }`}
              >
                <i className={`${link.icon} text-sm`}></i>
                <span>{link.label}</span>
              </a>
            ))}
          </nav>
        </div>
      </div>

      {/* History */}
      <section id="histoire" className="py-10 md:py-14 bg-white">
        <div className="w-full px-4 md:px-6 lg:px-8">
          <div className="max-w-5xl mx-auto">
            <div className="flex flex-col md:flex-row gap-8 md:gap-12 items-center">
              <div className="w-full md:w-1/2">
                <img
                  src={blocks['about.history']?.image || undefined}
                  alt={t('about.history')}
                  className="w-full h-64 md:h-80 object-cover rounded-2xl"
                />
              </div>
              <div className="w-full md:w-1/2">
                <h2
                  className="text-2xl md:text-3xl font-bold text-gray-900 mb-4"
                  style={{ fontFamily: 'Playfair Display, serif' }}
                >
                  {t('about.history')}
                </h2>
                <div className="w-16 h-1 bg-amber-500 rounded-full mb-6"></div>
                <p className="text-gray-600 text-sm leading-relaxed mb-4">
                  {t('about.historyText1')}
                </p>
                <p className="text-gray-600 text-sm leading-relaxed mb-4">
                  {t('about.historyText2')}
                </p>
                <p className="text-gray-600 text-sm leading-relaxed">
                  {t('about.historyText3')}
                </p>
                <BlockDetails block={blocks['about.history']} omit={['title','image','content','content2','content3']}/>
                <PageActions block={blocks['about.history']}/>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Vision & Mission */}
      <section id="vision" className="py-10 md:py-14 bg-[#FAF8F5]">
        <div className="w-full px-4 md:px-6 lg:px-8">
          <div className="max-w-5xl mx-auto grid grid-cols-1 md:grid-cols-2 gap-8 md:gap-12">
            {/* Vision */}
            <div className="bg-white rounded-2xl p-6 md:p-8 border border-gray-100">
              <div className="w-14 h-14 rounded-full bg-amber-50 flex items-center justify-center mb-6">
                <i className="ri-eye-line text-amber-600 text-2xl"></i>
              </div>
              <h2
                className="text-xl md:text-2xl font-bold text-gray-900 mb-4"
                style={{ fontFamily: 'Playfair Display, serif' }}
              >
                {t('about.vision')}
              </h2>
              <p className="text-gray-600 text-sm leading-relaxed">
                {blocks['about.vision']?.content ?? siteSettings.vision}
              </p>
              <BlockDetails block={blocks['about.vision']} omit={['title','content']}/>
                <PageActions block={blocks['about.vision']}/>
            </div>
            {/* Mission */}
            <div className="bg-white rounded-2xl p-6 md:p-8 border border-gray-100">
              <div className="w-14 h-14 rounded-full bg-[#2D5F3F]/10 flex items-center justify-center mb-6">
                <i className="ri-flag-line text-[#2D5F3F] text-2xl"></i>
              </div>
              <h2
                className="text-xl md:text-2xl font-bold text-gray-900 mb-4"
                style={{ fontFamily: 'Playfair Display, serif' }}
              >
                {t('about.mission')}
              </h2>
              <p className="text-gray-600 text-sm leading-relaxed">
                {blocks['about.mission']?.content ?? siteSettings.mission}
              </p>
              <BlockDetails block={blocks['about.mission']} omit={['title','content']}/>
                <PageActions block={blocks['about.mission']}/>
            </div>
          </div>
        </div>
      </section>

      {/* Values */}
      {!!values.length && <section id="valeurs" className="py-10 md:py-14 bg-white">
        <div className="w-full px-4 md:px-6 lg:px-8">
          <div className="max-w-5xl mx-auto">
            <div className="text-center mb-8 md:mb-10">
              <h2
                className="text-2xl md:text-3xl font-bold text-gray-900 mb-2"
                style={{ fontFamily: 'Playfair Display, serif' }}
              >
                {t('about.values')}
              </h2>
              <div className="w-16 h-1 bg-amber-500 rounded-full mx-auto"></div>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 md:gap-5">
              {values.map((value, index) => (
                <div
                  key={index}
                  className="bg-[#FAF8F5] rounded-xl p-5 md:p-6 border border-gray-100 hover:shadow-md transition-all"
                >
                  <div className="w-12 h-12 rounded-full bg-amber-50 flex items-center justify-center mb-4">
                    <i className={`${value.icon} text-amber-600 text-xl`}></i>
                  </div>
                  <h3 className="font-semibold text-gray-900 mb-2 text-sm">
                    {value.block.title}
                  </h3>
                  {value.block.image && <img src={value.block.image} alt={value.block.imageAlt || ''} className="w-full h-40 object-cover rounded-lg mb-3"/>}
                  <p className="text-gray-500 text-xs leading-relaxed">
                    {value.block.content}
                  </p>
                  <BlockDetails block={value.block} omit={['title','image','content']}/><PageActions block={value.block}/>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>}

      {faceToFace && <section id="face-a-face" className="py-10 md:py-14 bg-[#FAF8F5]">
        <div className="max-w-5xl mx-auto px-5 space-y-4">
          <h2 className="text-2xl md:text-3xl font-bold">{faceToFace.title || 'Face-à-face'}</h2>
          {faceToFace.subtitle && <p className="text-gray-600">{faceToFace.subtitle}</p>}
          {faceToFace.image && <img src={faceToFace.image} alt={faceToFace.imageAlt || ''} className="w-full max-h-96 object-cover rounded-xl"/>}
          {[faceToFace.content,faceToFace.content2,faceToFace.content3].filter(Boolean).map((text,i)=><p key={i} className="whitespace-pre-wrap text-gray-700">{text}</p>)}
          {!!faceToFace.items?.length && <div className="grid gap-4 md:grid-cols-2">{faceToFace.items.map((item,i)=><article key={i} className="bg-white p-5 rounded-xl space-y-2">
            {item.image && <img src={item.image} alt="" className="w-full max-h-64 object-cover rounded-lg"/>}
            {item.title && <h3 className="font-semibold text-lg">{item.title}</h3>}
            {item.text && <p className="whitespace-pre-wrap text-gray-700">{item.text}</p>}
          </article>)}</div>}
          <PageActions block={faceToFace}/>
        </div>
      </section>}

      {/* Pastor */}
      <section id="pasteur" className="py-10 md:py-14 bg-[#FAF8F5]">
        <div className="w-full px-4 md:px-6 lg:px-8">
          <div className="max-w-4xl mx-auto">
            <div className="flex flex-col md:flex-row items-center gap-8 md:gap-12">
              <div className="w-full md:w-2/5 flex-shrink-0">
                <img
                  src={blocks['about.pastor']?.image || siteSettings.pastor.photo || undefined}
                  alt={siteSettings.pastor.name}
                  className="w-full h-72 md:h-96 object-cover rounded-2xl"
                />
              </div>
              <div className="w-full md:w-3/5">
                <h2
                  className="text-2xl md:text-3xl font-bold text-gray-900 mb-4"
                  style={{ fontFamily: 'Playfair Display, serif' }}
                >
                  {t('about.pastor')}
                </h2>
                <div className="w-16 h-1 bg-amber-500 rounded-full mb-6"></div>
                <h3 className="text-lg font-semibold text-gray-900 mb-1">
                  {siteSettings.pastor.name}
                </h3>
                <p className="text-amber-600 text-sm font-medium mb-4">
                  {blocks['about.pastor']?.subtitle ?? siteSettings.pastor.title}
                </p>
                <p className="text-gray-600 text-sm leading-relaxed mb-4">
                  {t('about.pastorBio1')}
                </p>
                <p className="text-gray-600 text-sm leading-relaxed mb-4">
                  {t('about.pastorBio2')}
                </p>
                <p className="text-gray-600 text-sm leading-relaxed">
                  {t('about.pastorBio3')}
                </p>
                <div className="mt-6"><SocialLinks/></div>
                <BlockDetails block={blocks['about.pastor']} omit={['title','subtitle','image','content','content2','content3']}/>
                <PageActions block={blocks['about.pastor']}/>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Goals */}
      <section id="objectifs" className="py-10 md:py-14 bg-[#2D5F3F]">
        <div className="w-full px-4 md:px-6 lg:px-8">
          <div className="max-w-4xl mx-auto">
            <div className="text-center mb-8 md:mb-10">
              <h2
                className="text-2xl md:text-3xl font-bold text-white mb-2"
                style={{ fontFamily: 'Playfair Display, serif' }}
              >
                {t('about.goals')}
              </h2>
              <div className="w-16 h-1 bg-amber-500 rounded-full mx-auto"></div>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 md:gap-5">
              {goals.map((goal, index) => (
                <div
                  key={index}
                  className="bg-white/10 backdrop-blur-sm rounded-xl p-5 md:p-6 border border-white/20"
                >
                  <div className="w-10 h-10 rounded-full bg-amber-500 flex items-center justify-center mb-4">
                    <span className="text-white font-bold text-sm">{index + 1}</span>
                  </div>
                  <p className="text-white/90 text-sm leading-relaxed">
                    {typeof goal==='string'?goal:goal.title}
                  </p>
                  {goal?.image && <img src={goal.image} alt="" className="w-full max-h-48 object-contain mt-3"/>}
                  {goal?.text && <p className="mt-2 text-white/90 text-sm whitespace-pre-wrap">{goal.text}</p>}
                </div>
              ))}
            </div>
            <div className="mt-10 text-center">
              <BlockDetails block={blocks['about.goals']} omit={['title','items']}/>
                <PageActions block={blocks['about.goals']} dark fallback={[{label:t('about.joinMission'),url:'/contact'}]}/>
            </div>
          </div>
        </div>
      </section>
      <PageExtras page="about" />
    </div>
  );
}

export default About;
