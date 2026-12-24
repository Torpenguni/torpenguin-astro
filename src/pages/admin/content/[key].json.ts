import type { APIRoute } from 'astro';
import { sourcePosts, type SourcePost } from '../../../lib/cms-source';

export const getStaticPaths = () => sourcePosts().map((post) => ({ params: { key: post.key }, props: { post } }));

export const GET: APIRoute = ({ props }) => {
  const { slug, hash, data, body } = props.post as SourcePost;
  return new Response(JSON.stringify({ slug, hash, data, body }), { headers: { 'content-type': 'application/json' } });
};
