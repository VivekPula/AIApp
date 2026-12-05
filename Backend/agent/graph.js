import { StateGraph, START, END } from '@langchain/langgraph';
import { AgentState } from './state.js';
import {
  loadCustomerContext,
  retrieveKnowledge,
  decide,
  executeSupportAction,
  generateReply,
  escalateToHuman,
} from './nodes.js';

export const routeDecision = (state) => {
  if (state.decision?.action === 'escalate') return 'escalateToHuman';
  if (state.decision?.action === 'execute_action') return 'executeSupportAction';
  return 'generateReply';
};

export const buildAgentGraph = (overrides = {}) => {
  const nodes = {
    loadCustomerContext,
    retrieveKnowledge,
    decide,
    executeSupportAction,
    generateReply,
    escalateToHuman,
    ...overrides,
  };

  return new StateGraph(AgentState)
    .addNode('loadCustomerContext', nodes.loadCustomerContext)
    .addNode('retrieveKnowledge', nodes.retrieveKnowledge)
    .addNode('decide', nodes.decide)
    .addNode('executeSupportAction', nodes.executeSupportAction)
    .addNode('generateReply', nodes.generateReply)
    .addNode('escalateToHuman', nodes.escalateToHuman)
    .addEdge(START, 'loadCustomerContext')
    .addEdge('loadCustomerContext', 'retrieveKnowledge')
    .addEdge('retrieveKnowledge', 'decide')
    .addConditionalEdges('decide', routeDecision, {
      generateReply: 'generateReply',
      executeSupportAction: 'executeSupportAction',
      escalateToHuman: 'escalateToHuman',
    })
    .addEdge('executeSupportAction', 'generateReply')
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
    actionResult: result.actionResult,
    escalationReason: result.escalationReason,
  };
};
