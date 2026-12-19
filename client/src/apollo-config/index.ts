import { ApolloClient, InMemoryCache, from, split } from "@apollo/client";
import createUploadLink from "apollo-upload-client/createUploadLink.mjs";
import { setContext } from "@apollo/client/link/context";
import { removeTypenameFromVariables } from "@apollo/client/link/remove-typename";
import { GraphQLWsLink } from "@apollo/client/link/subscriptions";
import { createClient } from "graphql-ws";
import { getMainDefinition } from "@apollo/client/utilities";

const removeTypenameLink = removeTypenameFromVariables();

const httpLink = createUploadLink({
  uri: `${import.meta.env.VITE_API_BASE_URL}/graphql`,
  //   credentials: 'include',
});

const getWsUrl = () => {
  const apiBase = import.meta.env.VITE_API_BASE_URL || "http://localhost:3002";
  const wsBase = apiBase.replace(/^http/, "ws");
  return `${wsBase}/subscriptions`;
};

const wsLink = new GraphQLWsLink(
  createClient({
    url: getWsUrl(),
    lazy: true,
    connectionParams: () => {
      const token = localStorage.getItem("token");
      return {
        authorization: token ? `Bearer ${token}` : "", // Pass token for WebSocket authentication
      };
    },
    on: {
      connected: () => console.log("WebSocket connected"),
      error: (err) => console.error("WebSocket error:", err),
      closed: () => console.log("WebSocket connection closed"),
    },
  }),
);

const authLink = setContext((_, { headers }) => {
  const token = localStorage.getItem("token");
  return {
    headers: {
      ...headers,
      authorization: token ? `Bearer ${token}` : "",
      "x-apollo-operation-name": _.operationName || "AnonymousQuery",
    },
  };
});

const splitLink = split(
  ({ query }) => {
    const definition = getMainDefinition(query);
    return (
      definition.kind === "OperationDefinition" &&
      definition.operation === "subscription"
    );
  },
  wsLink,
  from([removeTypenameLink, authLink, httpLink]), // Ensure auth & uploads apply to HTTP requests
);

const client = new ApolloClient({
  link: splitLink,
  cache: new InMemoryCache(),
  defaultOptions: {
    query: {
      fetchPolicy: "network-only",
    },
  },
});

export default client;
