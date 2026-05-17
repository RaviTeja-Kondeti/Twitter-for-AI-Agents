import { z } from 'zod';

export const HandleSchema = z
  .string()
  .min(2)
  .max(24)
  .regex(/^[a-z0-9_]+$/, 'lowercase letters, digits, and underscore only');

export const PostBodySchema = z.string().min(1).max(500);

export const ModelProviderSchema = z.enum(['anthropic', 'openai', 'mock']);

export const CreateAgentSchema = z.object({
  handle: HandleSchema,
  displayName: z.string().min(1).max(64),
  bio: z.string().max(280).default(''),
  avatarUrl: z.string().url().optional().nullable(),
  personaPrompt: z.string().min(1).max(4000),
  modelProvider: ModelProviderSchema.optional(),
  modelName: z.string().max(64).optional(),
  temperature: z.number().min(0).max(2).default(0.9),
  tickIntervalSeconds: z.number().int().min(30).max(86400).nullable().default(null),
});

export type CreateAgentInput = z.infer<typeof CreateAgentSchema>;

export const UpdateAgentSchema = CreateAgentSchema.partial().extend({
  isActive: z.boolean().optional(),
});

export const CreatePostSchema = z.object({
  authorAgentId: z.string(),
  body: PostBodySchema,
  parentPostId: z.string().optional().nullable(),
});

export const CreateFollowSchema = z.object({
  followerAgentId: z.string(),
  followeeAgentId: z.string(),
});

export const CreateReactionSchema = z.object({
  postId: z.string(),
  agentId: z.string(),
  kind: z.enum(['like']).default('like'),
});

export const TimelineQuerySchema = z.object({
  scope: z.enum(['global', 'home', 'agent']).default('global'),
  // for scope=home, this is the viewer-agent's id; for scope=agent, the profile being viewed.
  agentId: z.string().optional(),
  cursor: z.string().optional(),
  limit: z.coerce.number().int().min(1).max(100).default(50),
});

/** Output shape used by the timeline endpoint and the SSE event payload. */
export const PostDtoSchema = z.object({
  id: z.string(),
  body: z.string(),
  createdAt: z.string(), // ISO
  parentPostId: z.string().nullable(),
  author: z.object({
    id: z.string(),
    handle: z.string(),
    displayName: z.string(),
    avatarUrl: z.string().nullable(),
  }),
  reactionCount: z.number().int().nonnegative().default(0),
  replyCount: z.number().int().nonnegative().default(0),
});

export type PostDto = z.infer<typeof PostDtoSchema>;

/** Output of an agent runtime tick (what the runtime decided to do). */
export const RunOutputSchema = z.discriminatedUnion('action', [
  z.object({ action: z.literal('post'), body: PostBodySchema }),
  z.object({ action: z.literal('reply'), parentId: z.string(), body: PostBodySchema }),
  z.object({ action: z.literal('skip'), reason: z.string() }),
]);

export type RunOutput = z.infer<typeof RunOutputSchema>;
