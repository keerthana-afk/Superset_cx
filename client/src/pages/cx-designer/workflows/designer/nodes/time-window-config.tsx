import React, { useState } from "react";
import {
  Form,
  Typography,
  Button,
  Checkbox,
  TimePicker,
  DatePicker,
  Row,
  Col,
  Switch,
  Tooltip,
  Table,
} from "antd";
import dayjs from "dayjs";
import { useQuery } from "@apollo/client";
import { DeleteOutlined } from "@ant-design/icons";
import { GET_CX_TREE_WITH_DETAILS } from "../../../Utils/mocks";
import CustomInput from "../../../../../common/input";
import CustomSelect from "../../../../../common/select";

const { Text } = Typography;

interface TimeWindowNodeProps {
  formData: any;
  handleFormChange: (field: string, value: any) => void;
  isTurboDark?: boolean;
  nameError?: string;
  workspace_id?: number;
  onFieldFocus?: (
    field: string,
    value: any,
    onInsert?: (val: string) => void,
    selectionStart?: number,
    selectionEnd?: number,
  ) => void;
  onCursorMove?: (selectionStart: number, selectionEnd: number) => void;
}

export default function TimeWindowNode({
  formData,
  handleFormChange,
  nameError,
  workspace_id,
  onFieldFocus,
  onCursorMove,
}: TimeWindowNodeProps) {
  const timeWindowConfig = React.useMemo(
    () => formData.timeWindowConfig || {},
    [formData.timeWindowConfig],
  );

  const {
    timeZone,
    moduleType,
    calendar = {},
    holiday = {},
    workWeek = {},
    comparisonType,
    comparisonVariable,
  } = timeWindowConfig;

  const formDataRef = React.useRef(formData);
  formDataRef.current = formData;

  const timeWindowConfigRef = React.useRef(timeWindowConfig);
  timeWindowConfigRef.current = timeWindowConfig;

  const onFieldFocusRef = React.useRef(onFieldFocus);
  onFieldFocusRef.current = onFieldFocus;

  const onCursorMoveRef = React.useRef(onCursorMove);
  onCursorMoveRef.current = onCursorMove;

  const [expandedTimeWindowNodeTags, setExpandedTimeWindowNodeTags] =
    useState(false);

  const handleNameChange = React.useCallback(
    (e: React.ChangeEvent<HTMLInputElement>) =>
      handleFormChange("nodeName", e.target.value),
    [handleFormChange],
  );

  const handleTimeWindowConfigChange = React.useCallback(
    (field: string, value: any) => {
      handleFormChange("timeWindowConfig", {
        ...timeWindowConfigRef.current,
        [field]: value,
      });
    },
    [handleFormChange],
  );

  const timeZones = React.useMemo(() => {
    return (Intl as any).supportedValuesOf
      ? (Intl as any).supportedValuesOf("timeZone")
      : ["UTC", "Asia/Kolkata", "America/New_York"];
  }, []);

  const { data: templatesData } = useQuery(GET_CX_TREE_WITH_DETAILS, {
    variables: {
      templateType: "Holiday List",
      workspaceId: workspace_id || 1,
    },
    fetchPolicy: "network-only",
  });

  const holidayOptions = React.useMemo(() => {
    return (
      templatesData?.getCXTreeWithDetails?.map((t: any) => ({
        label: t.template_name,
        value: String(t.id),
      })) || []
    );
  }, [templatesData]);

  const computedHolidayDetails = React.useMemo(() => {
    const selectedIds = holiday.holidays || [];
    if (!selectedIds.length) return {};

    if (templatesData?.getCXTreeWithDetails) {
      const liveDetails = selectedIds
        .map((id: any) =>
          templatesData.getCXTreeWithDetails.find(
            (t: { id: any }) => String(t.id) === String(id),
          ),
        )
        .filter(Boolean)
        .reduce(
          (
            acc: { [x: string]: any },
            t: { template_name: string; template_data: any },
          ) => {
            acc[t.template_name] = t.template_data;
            return acc;
          },
          {},
        );
      if (Object.keys(liveDetails).length > 0) {
        return liveDetails;
      }
    }
    return holiday.holidayDetails || {};
  }, [holiday.holidays, holiday.holidayDetails, templatesData]);

  React.useEffect(() => {
    if (
      templatesData?.getCXTreeWithDetails &&
      holiday.holidays &&
      holiday.holidays.length > 0
    ) {
      const freshDetails = holiday.holidays
        .map((id: any) =>
          templatesData.getCXTreeWithDetails.find(
            (t: { id: any }) => String(t.id) === String(id),
          ),
        )
        .filter(Boolean)
        .reduce(
          (
            acc: { [x: string]: any },
            t: { template_name: string; template_data: any },
          ) => {
            acc[t.template_name] = t.template_data;
            return acc;
          },
          {},
        );

      if (
        JSON.stringify(freshDetails) !== JSON.stringify(holiday.holidayDetails)
      ) {
        handleTimeWindowConfigChange("holiday", {
          ...holiday,
          holidayDetails: freshDetails,
        });
      }
    }
  }, [templatesData, holiday.holidays]);

  const ALL_WEEK_DAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
  return (
    <Form layout="vertical" className="pc-full-width">
      <div className="flex flex-col gap-3">
        <CustomInput
          label="Name"
          value={formData.nodeName || ""}
          placeholder="Enter name"
          onChange={(e: any) => handleNameChange(e as any)}
          error={nameError}
          isRequired={true}
        />

        <CustomInput
          label="Description"
          type="textarea"
          rows={3}
          value={formData.nodeDescription || ""}
          placeholder="Enter Description"
          onChange={(e: any) =>
            handleFormChange("nodeDescription", e.target.value)
          }
        />

        <CustomSelect
          label="Time Zone"
          value={timeZone || undefined}
          onChange={(value: any) =>
            handleTimeWindowConfigChange("timeZone", value)
          }
          showSearch
          placeholder="Select Time Zone"
          options={timeZones.map((tz: string) => ({
            label: tz,
            value: tz,
          }))}
        />

        <Row gutter={8}>
          <Col span={comparisonType === "Variable_Comparison" ? 12 : 24}>
            <CustomSelect
              label="Evaluation Source"
              value={comparisonType || undefined}
              onChange={(value: any) => {
                handleFormChange("timeWindowConfig", {
                  ...timeWindowConfigRef.current,
                  comparisonType: value,
                  comparisonVariable:
                    value === "Variable_Comparison" ? "" : null,
                });
              }}
              placeholder="Select Evaluation Source"
              options={[
                { label: "variable comparison", value: "Variable_Comparison" },
                { label: "current date/time", value: "current_date_time" },
              ]}
              className="pc-full-width"
            />
          </Col>
          {comparisonType === "Variable_Comparison" && (
            <Col span={12}>
              <CustomInput
                label="Variable"
                value={comparisonVariable || ""}
                onChange={(e: any) =>
                  handleTimeWindowConfigChange(
                    "comparisonVariable",
                    e.target.value,
                  )
                }
                placeholder="Select or enter variable"
                onFocus={(e: any) => {
                  const el = e.target;
                  const sel = el?.selectionStart ?? 0;
                  onFieldFocusRef.current?.(
                    "comparisonVariable",
                    timeWindowConfigRef.current.comparisonVariable || "",
                    (val: string) => {
                      const currentVal =
                        timeWindowConfigRef.current.comparisonVariable || "";
                      const start = el?.selectionStart ?? currentVal.length;
                      const end = el?.selectionEnd ?? start;
                      const newVal =
                        currentVal.slice(0, start) +
                        val +
                        currentVal.slice(end);
                      handleTimeWindowConfigChange(
                        "comparisonVariable",
                        newVal,
                      );

                      const newCursorPos = start + val.length;
                      setTimeout(() => {
                        try {
                          el.focus();
                          el.setSelectionRange(newCursorPos, newCursorPos);
                        } catch {
                          // ignore focus errors if input is unmounted
                        }
                      }, 0);
                      onCursorMoveRef.current?.(newCursorPos, newCursorPos);
                    },
                    sel,
                    el?.selectionEnd ?? sel,
                  );
                }}
                onSelect={(e: any) => {
                  const el = e.target;
                  onCursorMoveRef.current?.(
                    el?.selectionStart ?? 0,
                    el?.selectionEnd ?? 0,
                  );
                }}
                onKeyUp={(e: any) => {
                  const el = e.target;
                  onCursorMoveRef.current?.(
                    el?.selectionStart ?? 0,
                    el?.selectionEnd ?? 0,
                  );
                }}
                onClick={(e: any) => {
                  const el = e.target;
                  onCursorMoveRef.current?.(
                    el?.selectionStart ?? 0,
                    el?.selectionEnd ?? 0,
                  );
                }}
              />
            </Col>
          )}
        </Row>

        <CustomSelect
          label="Module Type"
          value={moduleType || undefined}
          onChange={(value: any) => {
            handleFormChange("timeWindowConfig", {
              ...timeWindowConfigRef.current,
              moduleType: value,
              calendar:
                value === "Calendar"
                  ? timeWindowConfigRef.current.calendar
                  : {},
              holiday:
                value === "Holiday" ? timeWindowConfigRef.current.holiday : {},
              workWeek:
                value === "Work Week"
                  ? timeWindowConfigRef.current.workWeek
                  : {},
            });
          }}
          placeholder="Select Module Type"
          options={[
            { label: "Calendar", value: "Calendar" },
            { label: "Holiday", value: "Holiday" },
            { label: "Work Week", value: "Work Week" },
          ]}
        />

        {moduleType === "Calendar" && (
          <>
            <Text strong>Start Time - End Time</Text>
            <Row gutter={8} className="pc-mt-sm">
              <Col span={12}>
                <TimePicker
                  use12Hours
                  format="h:mm:ss A"
                  value={
                    calendar.start ? dayjs(calendar.start, "HH:mm:ss") : null
                  }
                  onChange={(t) =>
                    handleTimeWindowConfigChange("calendar", {
                      ...calendar,
                      start: t ? t.format("HH:mm:ss") : null,
                    })
                  }
                  className="pc-full-width"
                />
              </Col>
              <Col span={12}>
                <TimePicker
                  use12Hours
                  format="h:mm:ss A"
                  value={calendar.end ? dayjs(calendar.end, "HH:mm:ss") : null}
                  onChange={(t) =>
                    handleTimeWindowConfigChange("calendar", {
                      ...calendar,
                      end: t ? t.format("HH:mm:ss") : null,
                    })
                  }
                  className="pc-full-width"
                />
              </Col>
            </Row>

            <Form.Item
              label={<Text strong>Start Date - End Date</Text>}
              className="pc-mt-sm"
            >
              <Row gutter={8}>
                <Col span={12}>
                  <DatePicker
                    value={
                      calendar.startDate ? dayjs(calendar.startDate) : null
                    }
                    onChange={(date) =>
                      handleTimeWindowConfigChange("calendar", {
                        ...calendar,
                        startDate: date ? date.format("YYYY-MM-DD") : null,
                      })
                    }
                    className="pc-full-width"
                    disabled={calendar.allDay}
                  />
                </Col>
                <Col span={12}>
                  <DatePicker
                    value={calendar.endDate ? dayjs(calendar.endDate) : null}
                    disabledDate={(current) => {
                      if (!calendar.startDate) return false;
                      return current && current < dayjs(calendar.startDate).startOf('day');
                    }}
                    onChange={(date) =>
                      handleTimeWindowConfigChange("calendar", {
                        ...calendar,
                        endDate: date ? date.format("YYYY-MM-DD") : null,
                      })
                    }
                    className="pc-full-width"
                    disabled={calendar.allDay}
                  />
                </Col>
              </Row>
            </Form.Item>

            <div className="pc-mt-lg">
              <Switch
                checked={calendar.allDay || false}
                onChange={(checked) =>
                  handleTimeWindowConfigChange("calendar", {
                    ...calendar,
                    allDay: checked,
                    startDate: checked ? null : calendar.startDate,
                    endDate: checked ? null : calendar.endDate,
                  })
                }
              />{" "}
              <Text strong>All Day</Text>
            </div>
          </>
        )}

        {moduleType === "Holiday" && (
          <>
            <CustomSelect
              label="Select Holidays"
              mode="multiple"
              placeholder="Select Holidays"
              value={holiday.holidays || []}
              onChange={(holidays: any) => {
                const selectedDetails = holidays
                  .map((id: any) =>
                    templatesData?.getCXTreeWithDetails?.find(
                      (t: { id: any }) => String(t.id) === String(id),
                    ),
                  )
                  .filter(Boolean)
                  .reduce(
                    (
                      acc: { [x: string]: any },
                      t: { template_name: string; template_data: any },
                    ) => {
                      acc[t.template_name] = t.template_data;
                      return acc;
                    },
                    {},
                  );

                handleTimeWindowConfigChange("holiday", {
                  ...holiday,
                  holidays,
                  holidayDetails: selectedDetails,
                });
              }}
              className="pc-full-width"
              options={holidayOptions}
            />

            {computedHolidayDetails &&
              Object.keys(computedHolidayDetails).length > 0 && (
                <div className="pc-mb-md">
                  <Text strong>Selected Holidays</Text>
                  <Table
                    className="pc-mt-sm"
                    dataSource={Object.entries(computedHolidayDetails).flatMap(
                      ([listName, data]: [string, any]) => {
                        const holidaysList: any[] = [];
                        if (Array.isArray(data)) {
                          holidaysList.push(...data);
                        } else if (data?.menu) {
                          const traverse = (nodes: any[]) => {
                            nodes.forEach((node) => {
                              if (
                                node.content_details &&
                                Array.isArray(node.content_details)
                              ) {
                                holidaysList.push(...node.content_details);
                              }
                              if (node.children || node.menu) {
                                traverse(node.children || node.menu);
                              }
                            });
                          };
                          traverse(data.menu);
                        } else if (data?.content_details) {
                          holidaysList.push(...data.content_details);
                        }

                        return holidaysList.map((h: any, i: number) => ({
                          key: `${listName}-${i}`,
                          listName,
                          label: h["Holiday Label"] || h.label || h.name || "",
                          startTime:
                            h["Start Time"] || h.start_time
                              ? dayjs(h["Start Time"] || h.start_time).format(
                                  "YYYY-MM-DD HH:mm:ss",
                                )
                              : "",
                          endTime:
                            h["End Time"] || h.end_time
                              ? dayjs(h["End Time"] || h.end_time).format(
                                  "YYYY-MM-DD HH:mm:ss",
                                )
                              : "",
                        }));
                      },
                    )}
                    columns={[
                      {
                        title: "Holiday List",
                        dataIndex: "listName",
                        key: "listName",
                      },
                      {
                        title: "Holiday Label",
                        dataIndex: "label",
                        key: "label",
                      },
                      {
                        title: "Start Time",
                        dataIndex: "startTime",
                        key: "startTime",
                      },
                      {
                        title: "End Time",
                        dataIndex: "endTime",
                        key: "endTime",
                      },
                    ]}
                    pagination={false}
                    size="small"
                  />
                </div>
              )}
          </>
        )}

        {moduleType === "Work Week" && (
          <>
            <div className="pc-mb-md">
              <Switch
                checked={workWeek.allDay || false}
                onChange={(checked) => {
                  if (checked) {
                    handleTimeWindowConfigChange("workWeek", {
                      ...workWeek,
                      allDay: true,
                      days:
                        Array.isArray(workWeek.days) && workWeek.days.length
                          ? workWeek.days
                          : [{ start: null, end: null }],
                    });
                  } else {
                    handleTimeWindowConfigChange("workWeek", {
                      ...workWeek,
                      allDay: false,
                      days:
                        typeof workWeek.days === "object" &&
                        !Array.isArray(workWeek.days)
                          ? workWeek.days
                          : {},
                    });
                  }
                }}
              />
              <Text strong style={{ marginLeft: 6 }}>
                All Day
              </Text>
            </div>

            {workWeek.allDay && Array.isArray(workWeek.days) && (
              <>
                <Text strong className="tw-subtitle">
                  Time Frames (All Days)
                </Text>

                {workWeek.days.map(
                  (
                    win: { start: string | null; end: string | null },
                    idx: number,
                  ) => (
                    <Row gutter={12} key={idx} className="pc-mb-sm">
                      <Col span={10}>
                        <TimePicker
                          use12Hours
                          format="h:mm:ss A"
                          value={
                            win.start ? dayjs(win.start, "HH:mm:ss") : null
                          }
                          onChange={(t) => {
                            const updated = [...workWeek.days];
                            updated[idx].start = t
                              ? t.format("HH:mm:ss")
                              : null;

                            handleTimeWindowConfigChange("workWeek", {
                              ...workWeek,
                              days: updated,
                            });
                          }}
                          className="pc-full-width"
                        />
                      </Col>

                      <Col span={10}>
                        <TimePicker
                          use12Hours
                          format="h:mm:ss A"
                          value={win.end ? dayjs(win.end, "HH:mm:ss") : null}
                          onChange={(t) => {
                            const updated = [...workWeek.days];
                            updated[idx].end = t ? t.format("HH:mm:ss") : null;

                            handleTimeWindowConfigChange("workWeek", {
                              ...workWeek,
                              days: updated,
                            });
                          }}
                          className="pc-full-width"
                        />
                      </Col>

                      <Col span={4}>
                        <Button
                          type="text"
                          danger
                          icon={<DeleteOutlined />}
                          onClick={() => {
                            const updated = workWeek.days.filter(
                              (_: any, i: number) => i !== idx,
                            );

                            handleTimeWindowConfigChange("workWeek", {
                              ...workWeek,
                              days: updated,
                            });
                          }}
                        />
                      </Col>
                    </Row>
                  ),
                )}

                <Button
                  type="link"
                  onClick={() => {
                    handleTimeWindowConfigChange("workWeek", {
                      ...workWeek,
                      days: [...workWeek.days, { start: null, end: null }],
                    });
                  }}
                  className="tw-link-btn"
                >
                  + Add Time Frame
                </Button>
              </>
            )}

            {!workWeek.allDay && !Array.isArray(workWeek.days) && (
              <>
                <Form.Item
                  label={<Text strong>Select Days</Text>}
                  className="pc-mb-sm"
                >
                  <Checkbox.Group
                    options={ALL_WEEK_DAYS}
                    value={Object.keys(workWeek.days || {})}
                    onChange={(selectedDays) => {
                      const updatedDays = { ...(workWeek.days || {}) };

                      selectedDays.forEach((day: string) => {
                        if (!updatedDays[day]) updatedDays[day] = [];
                      });

                      Object.keys(updatedDays).forEach((day) => {
                        if (!selectedDays.includes(day))
                          delete updatedDays[day];
                      });

                      handleTimeWindowConfigChange("workWeek", {
                        ...workWeek,
                        days: updatedDays,
                      });
                    }}
                  />
                </Form.Item>

                {Object.keys(workWeek.days || {}).map((day) => {
                  const frames = workWeek.days[day];

                  return (
                    <div key={day} className="tw-frame-card">
                      <div className="tw-frame-header">
                        <Text strong>{day}</Text>

                        <Button
                          type="link"
                          onClick={() => {
                            const updated = [
                              ...frames,
                              { start: null, end: null },
                            ];

                            handleTimeWindowConfigChange("workWeek", {
                              ...workWeek,
                              days: {
                                ...workWeek.days,
                                [day]: updated,
                              },
                            });
                          }}
                          className="tw-link-btn"
                        >
                          + Add Frame
                        </Button>
                      </div>

                      {frames.map(
                        (
                          win: { start: string | null; end: string | null },
                          idx: number,
                        ) => (
                          <Row gutter={12} key={idx} className="pc-mb-sm">
                            <Col span={10}>
                              <TimePicker
                                use12Hours
                                format="h:mm:ss A"
                                value={
                                  win.start
                                    ? dayjs(win.start, "HH:mm:ss")
                                    : null
                                }
                                onChange={(t) => {
                                  const updated = [...frames];
                                  updated[idx].start = t
                                    ? t.format("HH:mm:ss")
                                    : null;

                                  handleTimeWindowConfigChange("workWeek", {
                                    ...workWeek,
                                    days: {
                                      ...workWeek.days,
                                      [day]: updated,
                                    },
                                  });
                                }}
                                className="pc-full-width"
                              />
                            </Col>

                            <Col span={10}>
                              <TimePicker
                                use12Hours
                                format="h:mm:ss A"
                                value={
                                  win.end ? dayjs(win.end, "HH:mm:ss") : null
                                }
                                onChange={(t) => {
                                  const updated = [...frames];
                                  updated[idx].end = t
                                    ? t.format("HH:mm:ss")
                                    : null;

                                  handleTimeWindowConfigChange("workWeek", {
                                    ...workWeek,
                                    days: {
                                      ...workWeek.days,
                                      [day]: updated,
                                    },
                                  });
                                }}
                                className="pc-full-width"
                              />
                            </Col>

                            <Col span={4}>
                              <Button
                                type="text"
                                danger
                                icon={<DeleteOutlined />}
                                onClick={() => {
                                  const updated = frames.filter(
                                    (_: any, i: number) => i !== idx,
                                  );

                                  handleTimeWindowConfigChange("workWeek", {
                                    ...workWeek,
                                    days: {
                                      ...workWeek.days,
                                      [day]: updated,
                                    },
                                  });
                                }}
                              />
                            </Col>
                          </Row>
                        ),
                      )}
                    </div>
                  );
                })}
              </>
            )}
          </>
        )}

        <div className="pc-mt-lg">
          <CustomSelect
            label="Tags"
            mode="tags"
            open={false}
            className="pc-full-width"
            placeholder="Add custom tags"
            value={formData.timeWindowNodeTags || []}
            onChange={(tags: any) =>
              handleFormChange("timeWindowNodeTags", tags)
            }
            suffixIcon={null}
            options={[]}
            maxTagCount={expandedTimeWindowNodeTags ? undefined : 5}
            maxTagPlaceholder={(omitted: any) => (
              <Tooltip
                title={omitted
                  .map(({ label, value }: any) => label || value)
                  .join(", ")}
              >
                <Button
                  type="link"
                  size="small"
                  className="pc-tag-more-btn"
                  onClick={() => setExpandedTimeWindowNodeTags(true)}
                >
                  {`+${omitted.length} more`}
                </Button>
              </Tooltip>
            )}
          />
          {expandedTimeWindowNodeTags && (
            <Button
              type="link"
              size="small"
              onClick={() => setExpandedTimeWindowNodeTags(false)}
            >
              Collapse Tags
            </Button>
          )}
        </div>
      </div>
    </Form>
  );
}
