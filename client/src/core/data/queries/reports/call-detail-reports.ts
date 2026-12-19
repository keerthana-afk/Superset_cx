import { gql } from "@apollo/client";

export const GET_CALL_DETAIL_REPORT = gql`
  query ($input: CallDetailInput) {
    callDetails(input: $input) {
      totalCount
      callDetails {
        ch_id
        str_app_name
        str_ucid
        str_dnis
        str_cli
        str_callend_reason
        dt_start_time
        dt_end_time
        str_call_duration
        str_exit_location
        str_menu_traverse_path
        str_transfer_vdn
        str_preffered_language
        str_mpp_sessionid
        str_skill_name
        str_appserver
        Level_Overflow
        transferred_level
        UUI
      }
    }
  }
`;

export const GET_REPEATED_CALLER_REPORT = gql`
  query ($input: RepeatedCallerInput) {
    repeatedCaller(input: $input) {
      totalCount
      repeatedCaller {
        str_cli
        count
      }
    }
  }
`;

export const GET_MENU_SUMMARY_REPORT = gql`
  query ($input: MenuSummaryInput) {
    menuSummary(input: $input) {
      totalCount
      menuSummary {
        Date
        DNIS
        Menu_Name
        Menu_Count
      }
    }
  }
`;

export const CALL_OVERFLOW_SUMMARY_REPORT = gql`
  query ($input: callOverflowInput) {
    callOverflow(input: $input) {
      totalCount
      callOverflow {
        Date
        DNIS
        Total_Calls_Received_in_IVR
        Caller_Disconnected_Call_Count
        Caller_Disconnected_Call_Percentage
        Caller_Disconnected_Call_AHT
        IVR_Disconnected_Call_Count
        IVR_Disconnected_Call_Percentage
        IVR_Disconnected_Call_AHT
        Transferred_Call_Count
        Transferred_Call_Percentage
        Transferred_Call_AHT
        Overflow_Call_Count
        Overflow_Call_Percentage
      }
    }
  }
`;

export const DEPARTMENT_CALL_SUMMARY_REPORT = gql`
  query ($input: departmentCallSummaryInput) {
    departmentCallSummary(input: $input) {
      totalCount
      departmentCallSummary {
        summary_date
        DNIS
        department
        total_calls
        ivr_disconnected_calls
        ivr_disconnected_percentage
        ivr_disconnected_aht
        caller_disconnected_calls
        caller_disconnected_percentage
        caller_disconnected_aht
        transferred_calls
        transferred_percentage
        transferred_aht
      }
    }
  }
`;

export const CALL_DETAIL_OPTIONS = gql`
  query {
    getCallerNumbers {
      label
      value
    }
  }
`;

export const CALLER_ID_OPTIONS = gql`
  query {
    getCallerIds {
      label
      value
    }
    getCallerNumbers {
      label
      value
    }
  }
`;

export const GET_SURVEY_DETAIL_REPORT = gql`
  query ($input: SurveyDetailInput) {
    surveyDetails(input: $input) {
      totalCount
      surveyDetails {
        date
        SurveyName
        AgentLoginId
        Department
        Question1
        Answer1
        Question2
        Answer2
        Question3
        Answer3
        ANI
      }
    }
  }
`;

export const GET_SURVEY_SUMMARY_REPORT = gql`
  query ($input: SurveySummaryInput) {
    surveySummary(input: $input) {
      totalCount
      surveySummary {
        Date
        DNIS
        Survey_Name
        Question1
        Question2
        Question3
        Average_Score1
        Average_Score2
        Average_Score3
      }
    }
  }
`;

export const GET_SURVEY_DETAIL_OPTIONS = gql`
  query {
    getSurveyAgentIds {
      label
      value
    }
    getSurveyDepartments {
      label
      value
    }
    getSurveyCustomers {
      label
      value
    }
  }
`;

export const EXIT_MENU_OPTIONS = gql`
  query {
    getExitMenus {
      label
      value
    }
  }
`;
