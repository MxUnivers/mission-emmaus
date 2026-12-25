export default function AdminThumbnail({ src, alt = '', className = '' }) {
  const valid = typeof src === 'string' && /^(https?:\/\/|\/(?!\/))/i.test(src);
  return valid ? <img src={src} alt={alt} loading="lazy" className={'shrink-0 rounded-lg object-cover ' + className} /> : null;
}
