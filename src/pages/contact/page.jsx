import BlockDetails from '../../components/BlockDetails';
import SocialLinks from '../../components/SocialLinks';
import { contactValues } from '../../config/settings';
import PageExtras from '../../components/PageExtras';
import PageActions from '../../components/PageActions';
import { useState } from 'react';
import { useTranslation } from '../../hooks/useTranslation.jsx';
import { dataClient } from '../../lib/dataClient';
import { apiUrl } from '../../lib/api';
import { siteSettings } from '../../config/settings';
import Select from 'react-select';

function Contact() {
  const { t, locale, blocks } = useTranslation();
  const [formData, setFormData] = useState({
    name: '',
    email: '',
    phone: '',
    subject: '',
    message: '',
  });
  const [submitted, setSubmitted] = useState(false);
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [previewImage, setPreviewImage] = useState(null);
  const [imageFile, setImageFile] = useState(null);
  const subjects = [
    'Demande de prière', 'Renseignement général', 'Programme', 'Événement', 'Communauté',
    'Rendez-vous pastoral', 'Baptême', 'Mariage', 'Accompagnement', 'Bénévolat',
    'Partenariat', 'Média', 'Témoignage', 'Inscription', 'Don', 'Location de salle',
    'Formation', 'Jeunesse', 'Enfants', 'Couples', 'Hommes', 'Femmes', 'Seniors',
    'Mission', 'Musique', 'Technique', 'Transport', 'Visite', 'Autre', 'Urgent',
  ];

  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData((prev) => ({ ...prev, [name]: value }));
  };

  const handleImageChange = (e) => {
    const file = e.target.files[0];
    if (file) {
      setImageFile(file);
      const reader = new FileReader();
      reader.onloadend = () => {
        setPreviewImage(reader.result);
      };
      reader.readAsDataURL(file);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);

    try {
      let imageUrl = null;
      if (imageFile) {
        const response=await fetch(apiUrl+'/api/uploads/contact-image',{method:'POST',headers:{'Content-Type':imageFile.type},body:imageFile});
        const result=await response.json();
        if(!response.ok) throw new Error(result.message || 'Envoi de la pièce jointe impossible.');
        imageUrl=result.url;
      }

      const { error: insertError } = await dataClient.from('contact_messages').insert({
        name: formData.name,
        email: formData.email,
        phone: formData.phone,
        subject: formData.subject,
        message: formData.message,
        image_url: imageUrl,
        status: 'new',
      });

      if (insertError) throw insertError;

      setSubmitted(true);
      setTimeout(() => {
        setSubmitted(false);
        setFormData({ name: '', email: '', phone: '', subject: '', message: '' });
        setPreviewImage(null);
        setImageFile(null);
      }, 3000);
    } catch (err) {
      setError(err.message || t('common.sendError'));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div>
      {/* Hero */}
      <section className="relative min-h-[320px] md:min-h-[420px] py-10 flex items-center justify-center overflow-hidden">
        <img
          src={blocks['contact.hero']?.image || "https://readdy.ai/api/search-image?query=Warm%20welcoming%20church%20reception%20area%2C%20friendly%20people%20greeting%20visitors%2C%20modern%20church%20interior%20with%20warm%20golden%20lighting%2C%20hospitality%20desk%2C%20amber%20and%20inviting%20atmosphere%2C%20professional%20photography&width=1400&height=500&seq=contact-hero-1&orientation=landscape"}
          alt="Contact"
          className="absolute inset-0 w-full h-full object-cover"
        />
        <div className="absolute inset-0 bg-gradient-to-b from-black/40 via-black/30 to-black/40"></div>
        <div className="relative z-10 text-center text-white px-4">
          <h1
            className="text-3xl md:text-4xl lg:text-5xl font-bold mb-4"
            style={{ fontFamily: 'Playfair Display, serif' }}
          >
            {blocks['contact.hero']?.title ?? t('contact.title')}
          </h1>
          <p className="text-white/80 text-sm md:text-base max-w-2xl mx-auto">
            {blocks['contact.hero']?.subtitle ?? t('contact.subtitle')}
          </p>
            <PageActions block={blocks['contact.hero']} dark/>
        </div>
      </section><div className="max-w-5xl mx-auto px-5"><BlockDetails block={blocks['contact.hero']} omit={['title','subtitle','image']}/></div>

      {/* Contact Info + Form */}
      <section className="py-10 md:py-14 bg-white">
        <div className="w-full px-4 md:px-6 lg:px-8">
          <div className="max-w-6xl mx-auto">
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 md:gap-12">
              {/* Contact Info */}
              <div>
                <h2
                  className="text-xl md:text-2xl font-bold text-gray-900 mb-6"
                  style={{ fontFamily: 'Playfair Display, serif' }}
                >
                  {t('contact.info')}
                </h2>
                {blocks['contact.info']?.subtitle && <p className="text-gray-600 mb-4">{blocks['contact.info'].subtitle}</p>}
                {blocks['contact.info']?.content && <p className="text-gray-600 mb-4">{blocks['contact.info'].content}</p>}
                <BlockDetails block={blocks['contact.info']} omit={['title','subtitle','content']}/>
                <PageActions block={blocks['contact.info']}/>
                <div className="space-y-6">
                  {contactValues(siteSettings.addresses,siteSettings.address).map(address=><div key={address} className="flex gap-4 items-start">
                    <i className="ri-map-pin-line text-amber-600 text-xl"/><div><h3 className="font-semibold">{t('common.address')}</h3><p className="text-sm text-gray-600">{address}</p></div>
                  </div>)}
                  {contactValues(siteSettings.phones,siteSettings.phone).map(phone=><div key={phone} className="flex gap-4 items-center">
                    <i className="ri-phone-line text-amber-600 text-xl"/><a className="underline" href={'tel:'+phone.replace(/[^+0-9]/g,'')}>{phone}</a>
                  </div>)}
                  {contactValues(siteSettings.whatsappNumbers,siteSettings.whatsapp).map(phone=><div key={phone} className="flex gap-4 items-center">
                    <i className="ri-whatsapp-line text-amber-600 text-xl"/><a className="underline" target="_blank" rel="noopener noreferrer" href={'https://wa.me/'+phone.replace(/[^0-9]/g,'')}>WhatsApp {phone}</a>
                  </div>)}
                </div>
                <div className="mt-8 space-y-3"><h3 className="font-semibold">{t('common.followUs')}</h3><SocialLinks/></div>

                {/* Map placeholder */}
                <div className="mt-8 rounded-xl overflow-hidden border border-gray-100 min-h-48 md:min-h-64 bg-[#FAF8F5] flex flex-col justify-center">
                  {blocks['contact.map']?.image && <img className="w-full max-h-64 object-cover" src={blocks['contact.map'].image} alt={blocks['contact.map'].imageAlt || ''}/>}
                  <div className="text-center p-4 space-y-2">
                    <i className="ri-map-pin-2-line text-3xl text-amber-500 mb-2"></i>
                    <p className="text-gray-500 text-sm">{blocks['contact.map']?.title ?? t('common.googleMaps')}</p>
                    <p className="text-sm">{blocks['contact.map']?.content}</p>
                    {contactValues(siteSettings.addresses,siteSettings.address).map(address=><a key={address} className="block underline text-amber-700" target="_blank" rel="noopener noreferrer"
                      href={'https://www.google.com/maps/search/?api=1&query='+encodeURIComponent(address)}>{t('common.googleMaps')} · {address}</a>)}
                  </div>
                </div>
                <BlockDetails block={blocks['contact.map']} omit={['title','image','content']}/>
                <PageActions block={blocks['contact.map']}/>
              </div>

              {/* Form */}
              <div>
                <h2
                  className="text-xl md:text-2xl font-bold text-gray-900 mb-6"
                  style={{ fontFamily: 'Playfair Display, serif' }}
                >
                  {t('contact.form')}
                </h2>
                {error && (
                  <div className="mb-4 p-3 rounded-md bg-red-50 text-red-600 text-sm border border-red-200">
                    {error}
                  </div>
                )}
                <form onSubmit={handleSubmit} className="space-y-4">
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1.5">
                      {t('common.name')}
                    </label>
                    <input
                      type="text"
                      name="name"
                      value={formData.name}
                      onChange={handleChange}
                      required
                      className="w-full px-4 py-3 rounded-lg border border-gray-200 focus:border-amber-500 focus:ring-2 focus:ring-amber-500/20 outline-none text-sm transition-all"
                      placeholder={t('common.name')}
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1.5">
                      {t('common.email')}
                    </label>
                    <input
                      type="email"
                      name="email"
                      value={formData.email}
                      onChange={handleChange}
                      required
                      className="w-full px-4 py-3 rounded-lg border border-gray-200 focus:border-amber-500 focus:ring-2 focus:ring-amber-500/20 outline-none text-sm transition-all"
                      placeholder="email@example.com"
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1.5">
                      {t('common.phone')}
                    </label>
                    <input
                      type="tel"
                      name="phone"
                      value={formData.phone}
                      onChange={handleChange}
                      className="w-full px-4 py-3 rounded-lg border border-gray-200 focus:border-amber-500 focus:ring-2 focus:ring-amber-500/20 outline-none text-sm transition-all"
                      placeholder="+225 05 65 14 03 59"
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1.5">
                      {t('common.subject')}
                    </label>
                    <Select
                      options={subjects.map((subject) => ({ value: subject, label: subject }))}
                      value={formData.subject ? { value: formData.subject, label: formData.subject } : null}
                      onChange={(option) => setFormData((prev) => ({ ...prev, subject: option?.value || '' }))}
                      placeholder="Sélectionnez un sujet"
                      isSearchable
                      required
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1.5">
                      {t('common.message')}
                    </label>
                    <textarea
                      name="message"
                      value={formData.message}
                      onChange={handleChange}
                      required
                      rows={5}
                      maxLength={500}
                      className="w-full px-4 py-3 rounded-lg border border-gray-200 focus:border-amber-500 focus:ring-2 focus:ring-amber-500/20 outline-none text-sm transition-all resize-none"
                      placeholder={t('common.message')}
                    ></textarea>
                    <p className="text-gray-400 text-xs mt-1 text-right">
                      {formData.message.length}/500
                    </p>
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1.5">
                      {t('common.imageOptional')}
                    </label>
                    <input
                      type="file"
                      accept="image/*"
                      onChange={handleImageChange}
                      className="w-full px-4 py-3 rounded-lg border border-gray-200 text-sm file:mr-4 file:py-2 file:px-4 file:rounded-lg file:border-0 file:bg-amber-50 file:text-amber-700 file:text-xs file:font-medium"
                    />
                    {previewImage && (
                      <div className="mt-3 relative inline-block">
                        <img
                          src={previewImage}
                          alt="Preview"
                          className="w-32 h-32 object-cover rounded-lg"
                        />
                        <button
                          type="button"
                          onClick={() => { setPreviewImage(null); setImageFile(null); }}
                          className="absolute -top-2 -right-2 w-6 h-6 bg-red-500 text-white rounded-full flex items-center justify-center text-xs"
                        >
                          <i className="ri-close-line"></i>
                        </button>
                      </div>
                    )}
                  </div>
                  <button
                    type="submit"
                    disabled={submitting || submitted}
                    className={`w-full py-3.5 rounded-lg font-medium text-sm transition-all ${
                      submitted
                        ? 'bg-green-500 text-white'
                        : 'bg-amber-500 hover:bg-amber-600 text-white'
                    }`}
                  >
                    {submitted ? (
                      <span className="flex items-center justify-center gap-2">
                        <i className="ri-check-line"></i>
                        {t('common.messageSent')}
                      </span>
                    ) : submitting ? (
                      t('common.sending')
                    ) : (
                      t('common.send')
                    )}
                  </button>
                </form>
              </div>
            </div>
          </div>
        </div>
      </section>
      <PageExtras page="contact" />
    </div>
  );
}

export default Contact;
