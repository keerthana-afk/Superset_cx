import React, { useState, useRef, useEffect, useMemo } from "react";
import { DateRangePicker } from "react-bootstrap-daterangepicker";
import moment from "moment";
import "bootstrap-daterangepicker/daterangepicker.css";
import { DateRangePresets } from "../utils/constants";
import { Input } from "antd";
import { CloseCircleOutlined, CalendarOutlined } from "@ant-design/icons";

interface DateRangePickerProps {
  onChange?: (dateRange?: string[] | null) => void;
  size?: "small" | "large";
  value?: string[] | null;
  minDate?: moment.Moment;
  maxDate?: moment.Moment;
}

const defaultValue = {
  start: null,
  end: null,
};

const CommonDaterangePicker: React.FC<DateRangePickerProps> = ({
  onChange,
  size,
  value,
  minDate,
  maxDate,
}) => {
  const getDateValue = useMemo(() => {
    if (value && Array.isArray(value)) {
      return {
        start: moment(value[0]),
        end: moment(value[1]),
      };
    }
    return defaultValue;
  }, [value]);

  const [state, setState] = useState<{
    start: moment.Moment | null;
    end: moment.Moment | null;
  }>(getDateValue);

  const pickerRef = useRef<HTMLDivElement>(null);

  const { start, end } = state;

  const handleCallback = (start: moment.Moment, end: moment.Moment) => {
    setState({ start, end });
    onChange?.([start.clone().startOf("day").format(), end.clone().endOf("day").format()]);
  };

  const handleClear = (e: React.MouseEvent) => {
    e.stopPropagation();
    setState(defaultValue);
    onChange?.(null);
  };

  useEffect(() => {
    setState(getDateValue);
  }, [getDateValue, value]);

  return (
    <div ref={pickerRef} className="w-100 d-block" style={{ width: "100%", minWidth: 0 }}>
      <DateRangePicker
        key={start && end ? 'has-date' : 'empty'}
        initialSettings={{
          startDate: start ? start.clone().startOf("day").toDate() : undefined,
          endDate: end ? end.clone().startOf("day").toDate() : undefined,
          autoUpdateInput: false,
          ranges: DateRangePresets,
          alwaysShowCalendars: true,
          minDate,
          maxDate,
        }}
        onCallback={handleCallback}
      >
        <div className="w-100 d-block" style={{ width: "100%", minWidth: 0 }}>
          <Input
            className="form-control w-100"
            value={
              start && end
                ? `${start.clone().startOf("day").format("YYYY-MM-DD")} to ${end.clone().endOf("day").format("YYYY-MM-DD")}`
                : ""
            }
            placeholder="Select Date Range"
            readOnly
            size={size}
            onClick={() => pickerRef.current?.querySelector("button")?.click()}
            suffix={
              start && end ? (
                <CloseCircleOutlined
                  onClick={handleClear}
                  style={{ cursor: "pointer" }}
                />
              ) : (
                <CalendarOutlined />
              )
            }
          />
        </div>
      </DateRangePicker>
    </div>
  );
};

export default CommonDaterangePicker;
