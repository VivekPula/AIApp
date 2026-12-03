import { Annotation } from '@langchain/langgraph';

export const AgentState = Annotation.Root({
  userId: Annotation({
    reducer: (_, next) => next,
    default: () => '',
  }),
  conversationId: Annotation({
    reducer: (_, next) => next,
    default: () => '',
  }),
  userMessage: Annotation({
    reducer: (_, next) => next,
    default: () => '',
  }),
  history: Annotation({
    reducer: (_, next) => next,
    default: () => [],
  }),
  customerOrders: Annotation({
    reducer: (_, next) => next,
    default: () => [],
  }),
  retrievedDocs: Annotation({
    reducer: (_, next) => next,
    default: () => [],
  }),
  decision: Annotation({
    reducer: (_, next) => next,
    default: () => null,
  }),
  escalationReason: Annotation({
    reducer: (_, next) => next,
    default: () => '',
  }),
  reply: Annotation({
    reducer: (_, next) => next,
    default: () => '',
  }),
  status: Annotation({
    reducer: (_, next) => next,
    default: () => 'active',
  }),
});

