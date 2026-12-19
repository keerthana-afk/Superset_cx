export const parseLogs = () => [];
export const formatLogs = () => [];

export interface TimelineMessage {
  messageId: string;
  participant?: {
    participantType: string;
  };
  body?: {
    richMediaPayload?: any;
    elementText?: {
      text?: string;
    };
    elementType?: string;
    [key: string]: any;
  };
  [key: string]: any;
}

export const buildTimelineFromMessages = (
  logs: any,
  ...args: any[]
): TimelineMessage[] => [];
