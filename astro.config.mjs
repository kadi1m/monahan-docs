import { defineConfig } from 'astro/config';
import starlight from '@astrojs/starlight';
import starlightOpenAPI, { createOpenAPISidebarGroup } from 'starlight-openapi';
import projects from './src/generated/projects.json' with { type: 'json' };
import site from './site.mjs';

const apis = projects
  .filter((p) => p.api)
  .map((p) => ({ slug: p.slug, group: createOpenAPISidebarGroup() }));

export default defineConfig({
  site: site.site,
  base: site.base,
  integrations: [
    starlight({
      title: site.title,
      description: site.description,
      customCss: [
        '@fontsource-variable/archivo/wdth.css',
        '@fontsource-variable/jetbrains-mono',
        './src/styles/theme.css',
      ],
      components: {
        Head: './src/components/Head.astro',
        Header: './src/components/Header.astro',
        PageTitle: './src/components/PageTitle.astro',
        MobileMenuFooter: './src/components/MobileMenuFooter.astro',
        ThemeProvider: './src/components/ThemeProvider.astro',
      },
      routeMiddleware: './src/project.ts',
      plugins: apis.length
        ? [starlightOpenAPI(apis.map(({ slug, group }) => ({
            base: `${slug}/reference`,
            schema: `./src/generated/${slug}.yaml`,
            sidebar: { label: 'API reference', group },
          })))]
        : [],
      // One group per project. src/project.ts shows only the current one.
      sidebar: projects.map((p) => ({
        label: p.name,
        items: [
          { label: 'Overview', link: `/${p.slug}/` },
          ...p.sidebar.map((g) => ({ label: g.label, items: g.pages.map((page) => `${p.slug}/${page.slug}`) })),
          ...apis.filter((a) => a.slug === p.slug).map((a) => a.group),
        ],
      })),
    }),
  ],
});
