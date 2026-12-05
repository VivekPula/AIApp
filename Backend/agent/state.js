import { Annotation } from '@langchain/langgraph';

const replaceReducer = (_, next) => next;

export const AgentState = Annotation.Root({
  userId: Annotation({
    reducer: replaceReducer,
    default: () => '',
  }),
  conversationId: Annotation({
    reducer: replaceReducer,
    default: () => '',
  }),
  userMessage: Annotation({
    reducer: replaceReducer,
    default: () => '',
  }),
  history: Annotation({
    reducer: replaceReducer,
    default: () => [],
  }),
  customerOrders: Annotation({
    reducer: replaceReducer,
    default: () => [],
  }),
  customerPayments: Annotation({
    reducer: replaceReducer,
    default: () => [],
  }),
  customerReturns: Annotation({
    reducer: replaceReducer,
    default: () => [],
  }),
  customerRefunds: Annotation({
    reducer: replaceReducer,
    default: () => [],
  }),
  customerTickets: Annotation({
    reducer: replaceReducer,
    default: () => [],
  }),
  retrievedDocs: Annotation({
    reducer: replaceReducer,
    default: () => [],
  }),
  decision: Annotation({
    reducer: replaceReducer,
    default: () => null,
  }),
  actionResult: Annotation({
    reducer: replaceReducer,
    default: () => null,
  }),
  escalationReason: Annotation({
    reducer: replaceReducer,
    default: () => '',
  }),
  reply: Annotation({
    reducer: replaceReducer,
    default: () => '',
  }),
  status: Annotation({
    reducer: replaceReducer,
    default: () => 'active',
  }),
});
