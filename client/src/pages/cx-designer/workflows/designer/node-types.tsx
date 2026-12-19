import React from "react";
import {
  Variable,
  PhoneForwarded,
  Volume2,
  PhoneOff,
  Layout,
  PhoneCall,
  Users,
  Clock10,
  Workflow,
} from "lucide-react";
import {
  ApiNode,
  CollectNode,
  PageConnectorNode,
  PageEntryNode,
  QueueToNode,
  StandardNode,
  SymbolicNode,
  TerminalNode,
  ValidateNode,
  TimeWindowNode,
  StickyNoteNode,
} from "./node-helper";
import { EventHandlerNode, ConditionNode } from "./custom-nodes";

export const nodeTypes = {
  sticky: (props: any) => <StickyNoteNode {...props} />,
  start: (props: any) => (
    <TerminalNode
      {...props}
      icon={PhoneCall}
      isStart={true}
      defaultLabel="Start"
    />
  ),
  end: (props: any) => (
    <TerminalNode {...props} icon={PhoneOff} defaultLabel="End" />
  ),
  menu: (props: any) => <CollectNode {...props} type="menu" />,
  setvariable: (props: any) => (
    <StandardNode
      {...props}
      icon={Variable}
      color="#3f8cff"
      defaultLabel="SetVariable"
    />
  ),
  transfer: (props: any) => (
    <StandardNode
      {...props}
      icon={PhoneForwarded}
      color="#f59e0b"
      defaultLabel="Transfer"
    />
  ),
  api: (props: any) => <ApiNode {...props} />,
  announcement: (props: any) => (
    <StandardNode
      {...props}
      icon={Volume2}
      color="#14b8a6"
      defaultLabel="Announcement"
    />
  ),
  collect: (props: any) => <CollectNode {...props} type="collect" />,
  validate: (props: any) => <ValidateNode {...props} />,
  timewindow: (props: any) => <TimeWindowNode {...props} icon={Clock10} />,
  eventhandler: (props: any) => <EventHandlerNode {...props} />,
  condition: (props: any) => <ConditionNode {...props} />,
  symbolic: (props: any) => <SymbolicNode {...props} />,
  pageconnector: (props: any) => (
    <PageConnectorNode {...props} defaultLabel="PageConnector" />
  ),
  pageentry: (props: any) => (
    <PageEntryNode {...props} defaultLabel="Page Entry" icon={Workflow} />
  ),
  promptcollect: (props: any) => <CollectNode {...props} type="collect" />,
  properties: () => null,
  queueto: (props: any) => <QueueToNode {...props} icon={Users} />,
  QueueTo: (props: any) => <QueueToNode {...props} icon={Users} />,
  default: (props: any) => <StandardNode {...props} icon={Layout} />,
};
