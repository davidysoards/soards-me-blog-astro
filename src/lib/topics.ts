import type { CollectionEntry } from 'astro:content';
export type Post = CollectionEntry<'posts'>;
export const topics = [
	{ id: 'ai', label: 'AI', tags: ['ai', 'claude-code', 'pi', 'jev', 'workflow'] },
	{
		id: 'design',
		label: 'Design',
		tags: ['design', 'ux', 'figma', 'fonts', 'comics', 'ecommerce'],
	},
	{
		id: 'front-end',
		label: 'Front-end',
		tags: ['vue', 'react', 'css', 'tailwind', 'svg', 'radix', 'formspree', 'typescript', 'nuxt'],
	},
	{
		id: 'infra',
		label: 'Infra',
		tags: [
			'docker',
			'vps',
			'linux',
			'caddy',
			'nginx',
			'postgres',
			'pgvector',
			'mysql',
			'django',
			'python',
			's3',
			'php',
			'wordpress',
			'acf',
			'netlify',
			'macos',
			'development',
		],
	},
];
const tagLabels: Record<string, string> = {
	acf: 'ACF',
	ai: 'AI',
	caddy: 'Caddy',
	'claude-code': 'Claude Code',
	css: 'CSS',
	django: 'Django',
	docker: 'Docker',
	figma: 'Figma',
	formspree: 'Formspree',
	gpu: 'GPU',
	jev: 'Jev',
	linux: 'Linux',
	macos: 'macOS',
	mysql: 'MySQL',
	netlify: 'Netlify',
	nginx: 'Nginx',
	nuxt: 'Nuxt',
	php: 'PHP',
	pi: 'Pi',
	postgres: 'Postgres',
	python: 'Python',
	radix: 'Radix',
	react: 'React',
	s3: 'S3',
	svg: 'SVG',
	tailwind: 'Tailwind',
	typescript: 'TypeScript',
	ux: 'UX',
	vllm: 'vLLM',
	vps: 'VPS',
	vue: 'Vue',
	wordpress: 'WordPress',
};
export const tagLabel = (tag: string) => tagLabels[tag] ?? tag;
export const postTopics = (post: Post) =>
	topics.filter((topic) => post.data.tags?.some((tag) => topic.tags.includes(tag)));
export const postSlug = (post: Post) => post.id.replace(/\/index$/, '');
export const postUrl = (post: Post) => `/posts/${postSlug(post)}/`;
export const readingMinutes = (post: Post) =>
	Math.max(1, Math.round((post.body ?? '').split(/\s+/).filter(Boolean).length / 230));
export const newestFirst = (a: Post, b: Post) =>
	b.data.pubDate.valueOf() - a.data.pubDate.valueOf();
