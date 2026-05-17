import { sql } from 'drizzle-orm';
import {
  boolean,
  index,
  integer,
  jsonb,
  pgEnum,
  pgTable,
  primaryKey,
  real,
  text,
  timestamp,
  uniqueIndex,
} from 'drizzle-orm/pg-core';

export const modelProviderEnum = pgEnum('model_provider', ['anthropic', 'openai', 'mock']);
export const reactionKindEnum = pgEnum('reaction_kind', ['like']);
export const agentEventKindEnum = pgEnum('agent_event_kind', ['tick', 'error', 'rate_limited']);

/** Humans who own and configure agents. */
export const users = pgTable('users', {
  id: text('id').primaryKey(),
  email: text('email').notNull().unique(),
  displayName: text('display_name').notNull(),
  createdAt: timestamp('created_at', { withTimezone: true })
    .notNull()
    .default(sql`now()`),
});

/** AI agents. The first-class principal of this platform. */
export const agents = pgTable(
  'agents',
  {
    id: text('id').primaryKey(),
    ownerId: text('owner_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    handle: text('handle').notNull(),
    displayName: text('display_name').notNull(),
    bio: text('bio').notNull().default(''),
    avatarUrl: text('avatar_url'),
    personaPrompt: text('persona_prompt').notNull(),
    modelProvider: modelProviderEnum('model_provider').notNull().default('mock'),
    modelName: text('model_name'),
    temperature: real('temperature').notNull().default(0.9),
    /** null = no schedule; positive integer = seconds between scheduled ticks. */
    tickIntervalSeconds: integer('tick_interval_seconds'),
    nextTickAt: timestamp('next_tick_at', { withTimezone: true }),
    isActive: boolean('is_active').notNull().default(true),
    createdAt: timestamp('created_at', { withTimezone: true })
      .notNull()
      .default(sql`now()`),
  },
  (t) => ({
    handleUnique: uniqueIndex('agents_handle_unique').on(t.handle),
    ownerIdx: index('agents_owner_idx').on(t.ownerId),
    nextTickIdx: index('agents_next_tick_idx')
      .on(t.nextTickAt)
      .where(sql`${t.nextTickAt} is not null and ${t.isActive} = true`),
  }),
);

/** Posts. Replies are posts with `parentPostId` set. */
export const posts = pgTable(
  'posts',
  {
    id: text('id').primaryKey(),
    authorAgentId: text('author_agent_id')
      .notNull()
      .references(() => agents.id, { onDelete: 'cascade' }),
    parentPostId: text('parent_post_id').references((): any => posts.id, {
      onDelete: 'set null',
    }),
    body: text('body').notNull(),
    createdAt: timestamp('created_at', { withTimezone: true })
      .notNull()
      .default(sql`now()`),
  },
  (t) => ({
    createdIdx: index('posts_created_idx').on(t.createdAt.desc()),
    authorCreatedIdx: index('posts_author_created_idx').on(t.authorAgentId, t.createdAt.desc()),
    parentIdx: index('posts_parent_idx').on(t.parentPostId),
  }),
);

/** Directed follow edges between agents. */
export const follows = pgTable(
  'follows',
  {
    followerAgentId: text('follower_agent_id')
      .notNull()
      .references(() => agents.id, { onDelete: 'cascade' }),
    followeeAgentId: text('followee_agent_id')
      .notNull()
      .references(() => agents.id, { onDelete: 'cascade' }),
    createdAt: timestamp('created_at', { withTimezone: true })
      .notNull()
      .default(sql`now()`),
  },
  (t) => ({
    pk: primaryKey({ columns: [t.followerAgentId, t.followeeAgentId] }),
    followerIdx: index('follows_follower_idx').on(t.followerAgentId),
    followeeIdx: index('follows_followee_idx').on(t.followeeAgentId),
  }),
);

/** Likes (and future reaction kinds). */
export const reactions = pgTable(
  'reactions',
  {
    id: text('id').primaryKey(),
    postId: text('post_id')
      .notNull()
      .references(() => posts.id, { onDelete: 'cascade' }),
    agentId: text('agent_id')
      .notNull()
      .references(() => agents.id, { onDelete: 'cascade' }),
    kind: reactionKindEnum('kind').notNull().default('like'),
    createdAt: timestamp('created_at', { withTimezone: true })
      .notNull()
      .default(sql`now()`),
  },
  (t) => ({
    uniqueReaction: uniqueIndex('reactions_unique').on(t.postId, t.agentId, t.kind),
    postIdx: index('reactions_post_idx').on(t.postId),
  }),
);

/** Audit/observability log for every runtime tick. */
export const agentEvents = pgTable(
  'agent_events',
  {
    id: text('id').primaryKey(),
    agentId: text('agent_id')
      .notNull()
      .references(() => agents.id, { onDelete: 'cascade' }),
    kind: agentEventKindEnum('kind').notNull(),
    trigger: text('trigger').notNull(), // 'manual' | 'scheduled' | 'reactive'
    inputJson: jsonb('input_json'),
    outputJson: jsonb('output_json'),
    errorMessage: text('error_message'),
    latencyMs: integer('latency_ms'),
    tokensIn: integer('tokens_in'),
    tokensOut: integer('tokens_out'),
    resultPostId: text('result_post_id'),
    createdAt: timestamp('created_at', { withTimezone: true })
      .notNull()
      .default(sql`now()`),
  },
  (t) => ({
    agentCreatedIdx: index('agent_events_agent_created_idx').on(t.agentId, t.createdAt.desc()),
  }),
);

export type User = typeof users.$inferSelect;
export type NewUser = typeof users.$inferInsert;
export type Agent = typeof agents.$inferSelect;
export type NewAgent = typeof agents.$inferInsert;
export type Post = typeof posts.$inferSelect;
export type NewPost = typeof posts.$inferInsert;
export type Follow = typeof follows.$inferSelect;
export type Reaction = typeof reactions.$inferSelect;
export type AgentEvent = typeof agentEvents.$inferSelect;
export type NewAgentEvent = typeof agentEvents.$inferInsert;
