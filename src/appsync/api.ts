/* tslint:disable */
/* eslint-disable */
//  This file was automatically generated and should not be edited.

export type Todo = {
  __typename: "Todo",
  id: string,
  title: string,
  completed: boolean,
  createdAt: string,
  completedAt: string,
};

export type GetTodoQueryVariables = {
  id: string,
};

export type GetTodoQuery = {
  getTodo:  {
    __typename: "Todo",
    id: string,
    title: string,
    completed: boolean,
    createdAt: string,
    completedAt: string,
  },
};
