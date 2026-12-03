import { StateGraph, START, END } from '@langchain/langgraph';
import { AgentState } from './state.js';
import {
  loadCustomerContext,
  retrieveKnowledge,
  decide,
  generateReply,
  escalateToHuman,
} from './nodes.js';

export const routeDecision = (state) =>
  state.decision?.action === 'escalate' ? 'escalateToHuman' : 'generateReply';

export const buildAgentGraph = (overrides = {}) => {
  const nodes = {
    loadCustomerContext,
    retrieveKnowledge,
    decide,
    generateReply,
    escalateToHuman,
    ...overrides,
  };

  return new StateGraph(AgentState)
    .addNode('loadCustomerContext', nodes.loadCustomerContext)
    .addNode('retrieveKnowledge', nodes.retrieveKnowledge)
    .addNode('decide', nodes.decide)
    .addNode('generateReply', nodes.generateReply)
    .addNode('escalateToHuman', nodes.escalateToHuman)
    .addEdge(START, 'loadCustomerContext')
    .addEdge('loadCustomerContext', 'retrieveKnowledge')
    .addEdge('retrieveKnowledge', 'decide')
    .addConditionalEdges('decide', routeDecision, {
      generateReply: 'generateReply',
      escalateToHuman: 'escalateToHuman',
    })
    .addEdge('generateReply', END)
    .addEdge('escalateToHuman', END)
    .compile();
};

const compiledGraph = buildAgentGraph();

export const runAgent = async ({ userId, conversationId, userMessage, history = [] }) => {
  const result = await compiledGraph.invoke({
    userId,
    conversationId,
    userMessage,
    history: history.slice(-10),
  });

  return {
    reply: result.reply,
    status: result.status,
    decision: result.decision,
    escalationReason: result.escalationReason,
  };
};
