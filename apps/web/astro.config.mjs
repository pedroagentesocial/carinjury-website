// @ts-check
import { defineConfig } from 'astro/config';
import tailwind from '@astrojs/tailwind';
import react from '@astrojs/react';
import sitemap from '@astrojs/sitemap';
import vercel from '@astrojs/vercel';
// Solo en Windows: deja compilar sin permisos de symlink (ver el archivo).
import './scripts/symlinks-windows.mjs';

const SITE_URL = process.env.PUBLIC_SITE_URL ?? 'https://carinjuryclinics.com';

// https://astro.build/config
export default defineConfig({
  site: SITE_URL,
  output: 'server',
  adapter: vercel(),
  integrations: [
    tailwind({ applyBaseStyles: false }),
    react(),
    sitemap({
      i18n: {
        defaultLocale: 'es',
        locales: { es: 'es-US', en: 'en-US' },
      },
      // Excluir rutas internas / utilitarias del index
      filter: (page) => {
        const url = new URL(page);
        const path = url.pathname;
        // API endpoints
        if (path.startsWith('/api/')) return false;
        // Thank-you pages no se indexan
        if (path.endsWith('/thank-you') || path.endsWith('/thank-you/')) return false;
        // 404
        if (path === '/404' || path.endsWith('/404/')) return false;
        // Prototipos locales (en producción responden 404)
        if (path.startsWith('/prototypes')) return false;
        // Panel de administración
        if (/^\/(en\/)?admin(\/|$)/.test(path)) return false;
        // Landings de anuncios: solo tráfico pagado, llevan noindex
        if (/^\/(en\/)?ads(\/|$)/.test(path)) return false;
        // Sorteo del Mundial 2026: cerrado, lleva noindex
        if (/^\/sorteo(\/|$)/.test(path)) return false;
        // Landing de fiestas: solo para la campaña
        if (path.startsWith('/holidays')) return false;
        return true;
      },
      // Custom priority / changefreq por ruta
      serialize(item) {
        const url = new URL(item.url);
        const path = url.pathname.replace(/^\/en/, '') || '/';

        /** @type {(v: string) => import('sitemap').EnumChangefreq} */
        const cf = (v) => /** @type {any} */ (v);

        // Home: máxima prioridad
        if (path === '/' || path === '') {
          item.priority = 1.0;
          item.changefreq = cf('weekly');
        }
        // Services + Lawyer: alta prioridad (intent comercial)
        else if (path === '/services' || path === '/services/' || path === '/lawyer-approved' || path === '/lawyer-approved/') {
          item.priority = 0.9;
          item.changefreq = cf('monthly');
        }
        // About + Schedule + Form + Patient referral: importantes
        else if (
          path === '/aboutus' || path === '/aboutus/' ||
          path === '/schedule' || path === '/schedule/' ||
          path === '/form' || path === '/form/' ||
          path === '/patient-referral' || path === '/patient-referral/' ||
          path === '/faq' || path === '/faq/' ||
          path === '/location' || path === '/location/'
        ) {
          item.priority = 0.8;
          item.changefreq = cf('monthly');
        }
        // Ubicaciones (SEO local): hub + landings por ciudad — intent comercial alto
        else if (path === '/locations' || path === '/locations/' || path.startsWith('/locations/')) {
          item.priority = path === '/locations' || path === '/locations/' ? 0.8 : 0.7;
          item.changefreq = cf('monthly');
        }
        // Herramientas interactivas (imanes de leads): es /herramientas/*, en /tools/*
        else if (path.startsWith('/herramientas/') || path.startsWith('/tools/')) {
          item.priority = 0.7;
          item.changefreq = cf('monthly');
        }
        // Blog index: contenido fresco
        else if (path === '/blog' || path === '/blog/') {
          item.priority = 0.7;
          item.changefreq = cf('weekly');
        }
        // Artículos del blog
        else if (path.startsWith('/blog/')) {
          item.priority = 0.6;
          item.changefreq = cf('monthly');
        }
        // Privacy y otras
        else {
          item.priority = 0.4;
          item.changefreq = cf('yearly');
        }

        // Misma forma que el canonical: sin "/" final (salvo la portada).
        if (url.pathname.length > 1 && url.pathname.endsWith('/')) {
          url.pathname = url.pathname.replace(/\/+$/, '');
          item.url = url.toString();
        }
        return item;
      },
    }),
  ],
  i18n: {
    defaultLocale: 'es',
    locales: ['es', 'en'],
    routing: {
      prefixDefaultLocale: false,
    },
  },
  vite: {
    server: {
      proxy: {},
    },
  },
});
