import { defineRouteMiddleware } from '@astrojs/starlight/route-data';
import projects from './generated/projects.json';

const base = import.meta.env.BASE_URL.replace(/\/$/, '');
export const home = `${base}/`;

export const projectAt = (pathname: string) =>
  projects.find((p) => `${pathname}/`.startsWith(`${base}/${p.slug}/`));

// Inside a project, the page is about that project only: its sidebar, its name
// in the browser tab, and an edit link to its own repo.
export const onRequest = defineRouteMiddleware(({ locals, url }) => {
  const route = locals.starlightRoute;
  const project = projectAt(url.pathname);
  const title = (text: string) => {
    for (const tag of route.head) if (tag.tag === 'title') tag.content = text;
  };
  if (!project) {
    if (route.entry.data.title === route.siteTitle) title(route.siteTitle);
    return;
  }

  const group = route.sidebar.find((entry) => entry.type === 'group' && entry.label === project.name);
  if (group?.type === 'group') route.sidebar = group.entries;

  const inside = (link: typeof route.pagination.prev) =>
    link?.href.startsWith(`${base}/${project.slug}/`) ? link : undefined;
  route.pagination = { prev: inside(route.pagination.prev), next: inside(route.pagination.next) };

  title(`${route.entry.data.title} | ${project.name}`);

  const file = route.entry.filePath?.split(`src/content/docs/${project.slug}/`)[1];
  route.editUrl = file ? new URL(`https://github.com/${project.repo}/edit/main/docs/${file}`) : undefined;
});
