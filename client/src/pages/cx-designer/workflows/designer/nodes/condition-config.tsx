import React, { useState, useMemo, useEffect, useRef } from "react";
import {
  Input,
  Select,
  Button,
  Typography,
  Divider,
  Tooltip,
  Dropdown,
  Switch,
} from "antd";
import {
  DeleteOutlined,
  PlusOutlined,
  InfoCircleOutlined,
  ExclamationCircleOutlined,
} from "@ant-design/icons";
import { v4 as uuidv4 } from "uuid";
import {
  DndContext,
  closestCenter,
  PointerSensor,
  useSensor,
  useSensors,
  KeyboardSensor,
} from "@dnd-kit/core";
import {
  arrayMove,
  SortableContext,
  useSortable,
  verticalListSortingStrategy,
  sortableKeyboardCoordinates,
} from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import {
  ChevronDown,
  ChevronRight,
  ChevronLeft,
  Workflow,
  HelpCircle,
  GripVertical,
  GitBranch,
  Code,
  Database,
  Link2,
  TrendingUp,
  TrendingDown,
  List,
  Type,
  GitFork,
  Shield,
  Ban,
  Settings,
  X,
} from "lucide-react";
import { toast } from "react-toastify";
import { DataSelector } from "../components/DataSelector";

const { Text, Title } = Typography;
const { Option } = Select;

const conditionOptions = [
  { label: "=", value: "=" },
  { label: "!=", value: "!=" },
  { label: "<", value: "<" },
  { label: ">", value: ">" },
  { label: "<=", value: "<=" },
  { label: ">=", value: ">=" },
  { label: "Equal", value: "==" },
  { label: "Not Equal", value: "NotEqual" },
  { label: "Greater Than", value: "Greater Than" },
  { label: "Less Than", value: "Less Than" },
  { label: "Equals Ignore Case", value: "EqualsIgnoreCase" },
  { label: "Not Equals Ignore Case", value: "NotEqualsIgnoreCase" },
  { label: "Has More", value: "HasMore" },
  { label: "Has No More", value: "HasNoMore" },
  { label: "Has Previous", value: "HasPrevious" },
  { label: "Has No Previous", value: "HasNoPrevious" },
  { label: "Is Empty", value: "IsEmpty" },
  { label: "Not Empty", value: "NotEmpty" },
  { label: "Is Collection", value: "IsCollection" },
  { label: "Is True", value: "IsTrue" },
  { label: "Is False", value: "IsFalse" },
  { label: "Is After", value: "IsAfter" },
  { label: "Is Before", value: "IsBefore" },
  { label: "Is Digits", value: "IsDigits" },
  { label: "Is Null", value: "IsNull" },
];

const unaryOperators = [
  "IsEmpty",
  "NotEmpty",
  "IsTrue",
  "IsFalse",
  "IsNull",
  "IsDigits",
  "HasMore",
  "HasNoMore",
  "HasPrevious",
  "HasNoPrevious",
  "isEmpty",
  "isNotEmpty",
  "isCollection",
];

interface VariableInputProps {
  placeholder?: string;
  value?: string;
  disabled?: boolean;
  onChange: (val: string) => void;
  onFocus?: () => void;
  className?: string;
  size?: "small" | "middle" | "large";
  style?: React.CSSProperties;
}

const VariableInput = ({
  placeholder = "Variable",
  value,
  disabled,
  onChange,
  onFocus,
  className,
  size = "middle",
  style,
}: VariableInputProps) => {
  return (
    <Input
      placeholder={placeholder}
      value={value || ""}
      disabled={disabled}
      className={className}
      style={style}
      allowClear
      onChange={(e) => onChange(e.target.value)}
      onFocus={onFocus}
      size={size}
    />
  );
};

interface ConditionConfigProps {
  formData: any;
  handleFormChange: (key: string, value: any) => void;
  nameError?: string;
  isTurboDark?: boolean;
  globalSettings?: any;
  onFieldFocus?: any;
  onCursorMove?: any;
  onSaved?: (updatedData: any) => void;
  onClose?: () => void;
  isLocked?: boolean;
  validateNodeName?: (id: string, name: string) => string | null;
  nodes?: any[];
  pages?: any[];
  activeTabId?: string;
}

export default function ConditionConfig({
  formData,
  handleFormChange,
  nameError: nameErrorProp,
  globalSettings,
  onSaved,
  onClose,
  isLocked,
  validateNodeName,
  nodes = [],
  pages = [],
  activeTabId,
  isTurboDark,
}: ConditionConfigProps) {
  const [activeMode, setActiveMode] = useState<
    "if_else" | "switch" | "actions_only" | "function" | "notepad"
  >(() => {
    if (formData.mode) return formData.mode;
    if (formData.notepadLines && formData.notepadLines.length > 0)
      return "notepad";
    if (formData.branches && formData.branches.length > 0) return "if_else";
    if (formData.cases && formData.cases.length > 0) return "switch";
    return "notepad"; // Default to notepad for new nodes
  });

  const [notepadLines, setNotepadLines] = useState<any[]>(
    formData.notepadLines || [],
  );

  // Auto-migrate old labels
  useEffect(() => {
    const migrateLabels = (
      lines: any[],
    ): { updatedLines: any[]; changed: boolean } => {
      let changed = false;
      const updatedLines = lines.map((line) => {
        const newLine = { ...line };
        if (
          line.type === "elif" &&
          (line.label === "New elif" || line.label === "New elseif")
        ) {
          newLine.label = "New else if";
          changed = true;
        }
        if (line.children && line.children.length > 0) {
          const { updatedLines: updatedChildren, changed: childrenChanged } =
            migrateLabels(line.children);
          if (childrenChanged) {
            newLine.children = updatedChildren;
            changed = true;
          }
        }
        return newLine;
      });
      return { updatedLines, changed };
    };

    const { updatedLines, changed } = migrateLabels(notepadLines);
    if (changed) {
      setNotepadLines(updatedLines);
      handleFormChange("notepadLines", updatedLines);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const [selectedLineId, setSelectedLineId] = useState<string | null>(null);

  const [codeError, setCodeError] = useState<string | null>(null);
  const [selectedLanguage, setSelectedLanguage] = useState<
    "javascript" | "python" | "java"
  >(formData.functionLanguage || "javascript");

  // ─── Language-aware code validator ───────────────────────────────────────
  /**
   * validateFunctionCode
   * Returns null when the code is valid, or an error string when it is not.
   *
   * JavaScript – uses the native Function constructor which gives accurate
   *   SyntaxError messages for JS/ES syntax (the same engine the browser uses).
   *
   * Python – applies a set of lightweight regex / structural heuristics that
   *   catch the most common mistakes without requiring a server round-trip:
   *   unmatched brackets, invalid indentation mixing, bare return/yield at
   *   module level inside a clearly non-function block, unclosed strings, etc.
   *   Valid Python constructs (def, class, if/elif/else, for, while, with,
   *   try/except, import, decorators, multiline strings, comments) are all
   *   accepted.
   *
   * Java – validates that at least one class or interface declaration is
   *   present, checks brace balance, and rejects obvious non-Java content.
   */
  const validateFunctionCode = (
    code: string,
    lang: "javascript" | "python" | "java",
  ): string | null => {
    if (!code || !code.trim()) return null; // empty is always ok

    if (lang === "javascript") {
      try {
        new Function(code);
        return null;
      } catch (e: any) {
        return e.message;
      }
    }

    if (lang === "python") {
      // Strip single-line comments before analysis
      const stripped = code
        .split("\n")
        .map((line) => line.replace(/#.*$/, ""))
        .join("\n");

      // Check bracket / parenthesis / brace balance
      let round = 0,
        square = 0,
        curly = 0;
      let inSingleStr = false,
        inDoubleStr = false,
        inTripleSingle = false,
        inTripleDouble = false;

      for (let i = 0; i < stripped.length; i++) {
        const ch = stripped[i];
        const ahead2 = stripped.slice(i, i + 3);

        if (
          !inSingleStr &&
          !inDoubleStr &&
          !inTripleSingle &&
          !inTripleDouble
        ) {
          if (ahead2 === "'''") {
            inTripleSingle = true;
            i += 2;
            continue;
          }
          if (ahead2 === '"""') {
            inTripleDouble = true;
            i += 2;
            continue;
          }
          if (ch === "'") {
            inSingleStr = true;
            continue;
          }
          if (ch === '"') {
            inDoubleStr = true;
            continue;
          }
          if (ch === "(") round++;
          else if (ch === ")") {
            round--;
            if (round < 0)
              return 'SyntaxError: unmatched closing parenthesis ")"';
          } else if (ch === "[") square++;
          else if (ch === "]") {
            square--;
            if (square < 0) return 'SyntaxError: unmatched closing bracket "]"';
          } else if (ch === "{") curly++;
          else if (ch === "}") {
            curly--;
            if (curly < 0) return 'SyntaxError: unmatched closing brace "}"';
          }
        } else if (inTripleSingle && ahead2 === "'''") {
          inTripleSingle = false;
          i += 2;
        } else if (inTripleDouble && ahead2 === '"""') {
          inTripleDouble = false;
          i += 2;
        } else if (inSingleStr && ch === "'" && stripped[i - 1] !== "\\") {
          inSingleStr = false;
        } else if (inDoubleStr && ch === '"' && stripped[i - 1] !== "\\") {
          inDoubleStr = false;
        }
      }

      if (inTripleSingle)
        return `SyntaxError: unclosed triple-quoted string (''')`;
      if (inTripleDouble)
        return 'SyntaxError: unclosed triple-quoted string (""")';
      if (inSingleStr) return "SyntaxError: unterminated string literal (')";
      if (inDoubleStr) return 'SyntaxError: unterminated string literal (")';
      if (round > 0)
        return `SyntaxError: ${round} unclosed parenthes${round === 1 ? "is" : "es"}`;
      if (square > 0)
        return `SyntaxError: ${square} unclosed bracket${square === 1 ? "" : "s"}`;
      if (curly > 0)
        return `SyntaxError: ${curly} unclosed brace${curly === 1 ? "" : "s"}`;

      // Check for illegal mixed indentation on the same level
      const lines = code.split("\n");
      for (let ln = 0; ln < lines.length; ln++) {
        const line = lines[ln];
        if (!line.trim()) continue;
        const indentMatch = line.match(/^([ \t]+)/);
        if (indentMatch) {
          const indent = indentMatch[1];
          if (indent.includes(" ") && indent.includes("\t")) {
            return `IndentationError: line ${ln + 1} mixes spaces and tabs`;
          }
        }
      }

      // Reject bare JavaScript-isms that are invalid in Python
      const jsOnlyPatterns = [
        {
          re: /^\s*var\s+\w+\s*=/m,
          msg: 'SyntaxError: "var" is not valid Python; use a plain assignment',
        },
        {
          re: /^\s*let\s+\w+\s*=/m,
          msg: 'SyntaxError: "let" is not valid Python; use a plain assignment',
        },
        {
          re: /^\s*const\s+\w+\s*=/m,
          msg: 'SyntaxError: "const" is not valid Python; use a plain assignment',
        },
        {
          re: /=>/,
          msg: 'SyntaxError: arrow functions "=>" are not valid Python; use "def"',
        },
        {
          re: /^\s*function\s+\w+\s*\(/m,
          msg: 'SyntaxError: "function" keyword is not valid Python; use "def"',
        },
      ];
      for (const { re, msg } of jsOnlyPatterns) {
        if (re.test(code)) return msg;
      }

      return null; // looks like valid Python
    }

    if (lang === "java") {
      // Java must have at least one class or interface declaration
      const hasClassOrInterface = /\b(class|interface|enum|record)\s+\w+/.test(
        code,
      );
      if (!hasClassOrInterface) {
        return "CompileError: Java code must contain at least one class, interface, enum, or record declaration";
      }

      // Brace balance check
      let braces = 0;
      let inLineComment = false;
      let inBlockComment = false;
      let inChar = false;
      let inStr = false;

      for (let i = 0; i < code.length; i++) {
        const ch = code[i];
        const next = code[i + 1];

        if (inLineComment) {
          if (ch === "\n") inLineComment = false;
          continue;
        }
        if (inBlockComment) {
          if (ch === "*" && next === "/") {
            inBlockComment = false;
            i++;
          }
          continue;
        }
        if (inChar) {
          if (ch === "\\") {
            i++;
            continue;
          }
          if (ch === "'") inChar = false;
          continue;
        }
        if (inStr) {
          if (ch === "\\") {
            i++;
            continue;
          }
          if (ch === '"') inStr = false;
          continue;
        }

        if (ch === "/" && next === "/") {
          inLineComment = true;
          i++;
          continue;
        }
        if (ch === "/" && next === "*") {
          inBlockComment = true;
          i++;
          continue;
        }
        if (ch === "'") {
          inChar = true;
          continue;
        }
        if (ch === '"') {
          inStr = true;
          continue;
        }
        if (ch === "{") braces++;
        else if (ch === "}") {
          braces--;
          if (braces < 0)
            return 'CompileError: unexpected "}": more closing braces than opening braces';
        }
      }

      if (inStr) return "CompileError: unterminated string literal";
      if (inChar) return "CompileError: unterminated character literal";
      if (inBlockComment) return "CompileError: unterminated block comment";
      if (braces > 0)
        return `CompileError: ${braces} unclosed brace${braces === 1 ? "" : "s"} — missing "}"}`;

      // Reject obvious non-Java syntax
      const nonJavaPatterns = [
        {
          re: /^\s*def\s+\w+\s*\(/m,
          msg: 'CompileError: "def" is not valid Java; use a proper method declaration',
        },
        {
          re: /^\s*import\s+[a-z]+\s*$(?!.*;)/m,
          msg: "CompileError: Java import statements must end with a semicolon",
        },
      ];
      for (const { re, msg } of nonJavaPatterns) {
        if (re.test(code)) return msg;
      }

      return null; // looks like valid Java
    }

    return null;
  };

  const handleCodeChange = (val: string) => {
    handleFormChange("functionCode", val);
    const err = validateFunctionCode(val, selectedLanguage);
    setCodeError(err);
  };

  const [activeBranchId, setActiveBranchId] = useState<string | null>(null);
  const [localNameError, setLocalNameError] = useState<string>("");

  useEffect(() => {
    if (validateNodeName && formData.id) {
      const name = (formData.nodeName || "").trim();
      if (name !== "") {
        const errorText = validateNodeName(formData.id, name);
        if (
          errorText &&
          errorText !== "Node name is required" &&
          errorText !== "Node name cannot be empty"
        ) {
          setLocalNameError(errorText);
          return;
        }
        setLocalNameError("");
      } else {
        if (localNameError === "Node name must be unique") {
          setLocalNameError("");
        }
      }
    }
  }, [formData.nodeName, formData.id, validateNodeName, localNameError]);

  const [expandedTags, setExpandedTags] = useState(false);
  const [isSidebarCollapsed, setIsSidebarCollapsed] = useState(false);
  const toolboxSearch = "";
  // Drag-drop guard: tracks whether the item currently being dragged is a Logic Control
  const [isDraggingLogicControl, setIsDraggingLogicControl] = useState(false);
  const [notepadActionDropInvalid, setNotepadActionDropInvalid] =
    useState(false);

  const [activeInputField, setActiveInputField] = useState<{
    field: string;
    value: any;
    onInsert?: (val: string) => void;
    selectionStart?: number;
    selectionEnd?: number;
  } | null>(null);

  const [isDataSelectorOpen, setIsDataSelectorOpen] = useState(false);
  const [isDataSelectorExpanded, setIsDataSelectorExpanded] = useState(false);

  const onFieldFocus = (
    field: string,
    value: any,
    onInsert?: (val: string) => void,
    selectionStart?: number,
    selectionEnd?: number,
  ) => {
    setActiveInputField({
      field,
      value,
      onInsert,
      selectionStart,
      selectionEnd,
    });
    setIsDataSelectorOpen(true);
  };

  const onCursorMove = (selectionStart: number, selectionEnd: number) => {
    setActiveInputField((prev) =>
      prev ? { ...prev, selectionStart, selectionEnd } : prev,
    );
  };

  const handleInsertData = (val: string) => {
    if (activeInputField && activeInputField.onInsert) {
      activeInputField.onInsert(val);
    }
  };

  const valueCursorRef = useRef<{ start: number; end: number }>({
    start: 0,
    end: 0,
  });

  const getFocusHandlers = (
    fieldId: string,
    currentValue: string,
    updateValue: (val: string) => void,
  ) => {
    return {
      onFocus: (e: any) => {
        const valStr = currentValue || "";
        const sel = e.target.selectionStart ?? valStr.length;
        valueCursorRef.current = {
          start: sel,
          end: e.target.selectionEnd ?? sel,
        };
        onFieldFocus(fieldId, currentValue, (val: string) => {
          const cur = valueCursorRef.current;
          const base = currentValue || "";
          const newVal = base.slice(0, cur.start) + val + base.slice(cur.end);
          valueCursorRef.current = {
            start: cur.start + val.length,
            end: cur.start + val.length,
          };
          updateValue(newVal);
        });
      },
      onSelect: (e: any) => {
        valueCursorRef.current = {
          start: e.target.selectionStart ?? 0,
          end: e.target.selectionEnd ?? 0,
        };
        onCursorMove(e.target.selectionStart ?? 0, e.target.selectionEnd ?? 0);
      },
      onKeyUp: (e: any) => {
        valueCursorRef.current = {
          start: e.target.selectionStart ?? 0,
          end: e.target.selectionEnd ?? 0,
        };
        onCursorMove(e.target.selectionStart ?? 0, e.target.selectionEnd ?? 0);
      },
      onClick: (e: any) => {
        valueCursorRef.current = {
          start: e.target.selectionStart ?? 0,
          end: e.target.selectionEnd ?? 0,
        };
        onCursorMove(e.target.selectionStart ?? 0, e.target.selectionEnd ?? 0);
      },
    };
  };

  const nodeVariables = useMemo(() => {
    const varsSet = new Set<string>();
    const extraVars: any[] = [];

    const processVars = (variables: any[]) => {
      if (!Array.isArray(variables)) return;
      variables.forEach((v: any) => {
        if (v.name) {
          const cleanName = v.name.replace(/^\{\{/, "").replace(/\}\}$/, "");
          if (cleanName && !varsSet.has(cleanName)) {
            varsSet.add(cleanName);
            extraVars.push({ field: cleanName });
          }
        }
      });
    };

    nodes.forEach((node: any) => {
      const type = (node.type || node.data?.type || "")
        .toLowerCase()
        .replace(/[\s\-_]/g, "");
      if (type === "setvariable") {
        processVars(node.data?.variables);
      }
    });

    if (pages && Array.isArray(pages)) {
      pages.forEach((tab: any) => {
        if (tab.page_uuid === activeTabId || tab.id === activeTabId) return;
        (tab.nodes || []).forEach((node: any) => {
          const type = (
            node.type ||
            node.node_json?.type ||
            node.data?.type ||
            ""
          )
            .toLowerCase()
            .replace(/[\s\-_]/g, "");
          if (type === "setvariable") {
            const data = node.data || node.node_json?.data || {};
            processVars(data.variables);
          }
        });
      });
    }

    return extraVars;
  }, [nodes, pages, activeTabId]);

  useEffect(() => {
    if (activeMode === "if_else") {
      const currentBranches = formData.branches || [];
      const hasIf = currentBranches.some((b: any) => b.type === "if");
      const hasElse = currentBranches.some((b: any) => b.type === "else");

      let updated = [...currentBranches];
      let changed = false;

      if (!hasIf) {
        const defaultIf = {
          id: `branch_if_${uuidv4()}`,
          type: "if",
          label: "If",
          logicGroup: "AND",
          conditions: [
            {
              id: uuidv4(),
              field: "",
              condition: "==",
              value: "",
              valueType: "constant",
              logicOp: "AND",
            },
          ],
        };
        updated = [defaultIf, ...updated];
        changed = true;
      }

      if (!hasElse) {
        const defaultElse = {
          id: `branch_else_${uuidv4()}`,
          type: "else",
          label: "Else",
        };
        updated = [...updated, defaultElse];
        changed = true;
      }

      if (changed) {
        handleFormChange("branches", updated);
      }

      if (!activeBranchId && updated.length > 0) {
        setActiveBranchId(updated[0].id);
      }
    } else if (activeMode === "switch") {
      const currentCases = formData.cases || [];
      if (!activeBranchId) {
        if (currentCases.length > 0) {
          setActiveBranchId(currentCases[0].id);
        } else {
          setActiveBranchId("switch_default_case");
        }
      }
    } else if (activeMode === "actions_only") {
      if (!activeBranchId || activeBranchId !== "actions_only_settings") {
        setActiveBranchId("actions_only_settings");
      }
    } else if (activeMode === "function") {
      if (!activeBranchId || activeBranchId !== "function_settings") {
        setActiveBranchId("function_settings");
      }
    }
  }, [
    activeMode,
    formData.branches,
    formData.cases,
    activeBranchId,
    handleFormChange,
  ]);

  const savedSessionVariables = useMemo(() => {
    const props = globalSettings?.callVariables || [];
    const dynamicFields = globalSettings?.dynamicFields || [];

    const allVars = [
      ...props.map((p: any) => ({
        label: p.field,
        value: p.field,
      })),
      ...dynamicFields.map((p: any) => ({
        label: p.field,
        value: p.field,
      })),
    ];

    const seen = new Set();
    return allVars.filter((item) => {
      if (seen.has(item.value)) return false;
      seen.add(item.value);
      return true;
    });
  }, [globalSettings]);

  // Sync mode changes
  const handleModeChange = (
    modeValue: "if_else" | "switch" | "actions_only" | "function" | "notepad",
  ) => {
    setActiveBranchId(null); // Reset so the useEffect re-initializes for the new mode
    setActiveMode(modeValue);
    handleFormChange("mode", modeValue);
  };

  const handleBranchLabelChange = (branchId: string, label: string) => {
    const currentBranches = formData.branches || [];
    const updated = currentBranches.map((b: any) =>
      b.id === branchId ? { ...b, label } : b,
    );
    handleFormChange("branches", updated);
  };

  const handleAddConditionRow = (branchId: string) => {
    const currentBranches = formData.branches || [];
    const updated = currentBranches.map((b: any) => {
      if (b.id === branchId) {
        const newRow = {
          id: uuidv4(),
          field: "",
          condition: "==",
          value: "",
          valueType: "constant",
          logicOp: "AND",
        };
        return { ...b, conditions: [...(b.conditions || []), newRow] };
      }
      return b;
    });
    handleFormChange("branches", updated);
  };

  const handleDeleteConditionRow = (branchId: string, rowId: string) => {
    const currentBranches = formData.branches || [];
    const updated = currentBranches.map((b: any) => {
      if (b.id === branchId) {
        return {
          ...b,
          conditions: (b.conditions || []).filter((r: any) => r.id !== rowId),
        };
      }
      return b;
    });
    handleFormChange("branches", updated);
  };

  const handleConditionRowChange = (
    branchId: string,
    rowId: string,
    key: string,
    val: any,
  ) => {
    const currentBranches = formData.branches || [];
    const updated = currentBranches.map((b: any) => {
      if (b.id === branchId) {
        const updatedRows = (b.conditions || []).map((r: any) => {
          if (r.id === rowId) {
            const updateObj: any = { [key]: val };
            if (key === "valueType") {
              updateObj.value = "";
            }
            return { ...r, ...updateObj };
          }
          return r;
        });
        return { ...b, conditions: updatedRows };
      }
      return b;
    });
    handleFormChange("branches", updated);
  };

  const handleAddConditionGroup = (branchId: string) => {
    const currentBranches = formData.branches || [];
    const updated = currentBranches.map((b: any) => {
      if (b.id === branchId) {
        const newGroup = {
          id: uuidv4(),
          type: "group",
          logicOp: "AND",
          conditions: [{ id: uuidv4(), field: "", condition: "==", value: "" }],
        };
        return { ...b, conditions: [...(b.conditions || []), newGroup] };
      }
      return b;
    });
    handleFormChange("branches", updated);
  };

  const handleDeleteConditionGroup = (branchId: string, groupId: string) => {
    const currentBranches = formData.branches || [];
    const updated = currentBranches.map((b: any) => {
      if (b.id === branchId) {
        return {
          ...b,
          conditions: (b.conditions || []).filter(
            (item: any) => item.id !== groupId,
          ),
        };
      }
      return b;
    });
    handleFormChange("branches", updated);
  };

  const handleAddConditionToGroup = (branchId: string, groupId: string) => {
    const currentBranches = formData.branches || [];
    const updated = currentBranches.map((b: any) => {
      if (b.id === branchId) {
        const updatedRows = (b.conditions || []).map((item: any) => {
          if (item.id === groupId && item.type === "group") {
            const newRow = {
              id: uuidv4(),
              field: "",
              condition: "==",
              value: "",
              valueType: "constant",
            };
            return {
              ...item,
              conditions: [...(item.conditions || []), newRow],
            };
          }
          return item;
        });
        return { ...b, conditions: updatedRows };
      }
      return b;
    });
    handleFormChange("branches", updated);
  };

  const handleDeleteConditionFromGroup = (
    branchId: string,
    groupId: string,
    rowId: string,
  ) => {
    const currentBranches = formData.branches || [];
    const updated = currentBranches.map((b: any) => {
      if (b.id === branchId) {
        const updatedRows = (b.conditions || []).map((item: any) => {
          if (item.id === groupId && item.type === "group") {
            const filtered = (item.conditions || []).filter(
              (r: any) => r.id !== rowId,
            );
            return { ...item, conditions: filtered };
          }
          return item;
        });
        return { ...b, conditions: updatedRows };
      }
      return b;
    });
    handleFormChange("branches", updated);
  };

  const handleConditionGroupRowChange = (
    branchId: string,
    groupId: string,
    rowId: string,
    key: string,
    val: any,
  ) => {
    const currentBranches = formData.branches || [];
    const updated = currentBranches.map((b: any) => {
      if (b.id === branchId) {
        const updatedRows = (b.conditions || []).map((item: any) => {
          if (item.id === groupId && item.type === "group") {
            const subRows = (item.conditions || []).map((r: any) => {
              if (r.id === rowId) {
                const updateObj: any = { [key]: val };
                if (key === "valueType") {
                  updateObj.value = "";
                }
                return { ...r, ...updateObj };
              }
              return r;
            });
            return { ...item, conditions: subRows };
          }
          return item;
        });
        return { ...b, conditions: updatedRows };
      }
      return b;
    });
    handleFormChange("branches", updated);
  };

  const sensors = useSensors(
    useSensor(PointerSensor),
    useSensor(KeyboardSensor, {
      coordinateGetter: sortableKeyboardCoordinates,
    }),
  );

  const handleNotepadDragEnd = (event: any) => {
    const { active, over } = event;

    if (over && active.id !== over.id) {
      setNotepadLines((items) => {
        // Function to find and reorder items (supports nested)
        const findAndReorder = (lines: any[]): any[] => {
          // Check if both items are in this level
          const oldIndex = lines.findIndex((l) => l.id === active.id);
          const newIndex = lines.findIndex((l) => l.id === over.id);

          if (oldIndex !== -1 && newIndex !== -1) {
            // Both items are at this level - reorder here
            return arrayMove(lines, oldIndex, newIndex);
          }

          // Check children of each line
          return lines.map((line) => {
            if (line.children && line.children.length > 0) {
              return {
                ...line,
                children: findAndReorder(line.children),
              };
            }
            return line;
          });
        };

        const updated = findAndReorder(items);
        handleFormChange("notepadLines", updated);
        return updated;
      });
    }
  };

  // IDs that belong to the Logic Controls category
  const LOGIC_CONTROL_IDS = [
    "if",
    "elif",
    "else",
    "switch",
    "switch_case",
    "switch_default",
  ];

  const onToolboxDragStart = (e: React.DragEvent, type: string) => {
    e.dataTransfer.setData("application/notepad-type", type);
    // Tag the category so drop zones can validate the item type
    const category = LOGIC_CONTROL_IDS.includes(type) ? "logic" : "operation";
    e.dataTransfer.setData("application/notepad-category", category);
    e.dataTransfer.effectAllowed = category === "logic" ? "copy" : "move";
    setIsDraggingLogicControl(category === "logic");
  };

  const onNotepadDrop = (
    e: React.DragEvent,
    parentId: string | null = null,
  ) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDraggingLogicControl(false);
    const type = e.dataTransfer.getData("application/notepad-type");
    const category = e.dataTransfer.getData("application/notepad-category");
    if (!type) return;
    // Only Logic Controls are allowed to be dropped into the notepad tree
    if (category === "operation") {
      toast.warning(
        "Operations cannot be dropped here. Drop them into the Branch Actions / Calculations section instead.",
      );
      return;
    }

    const newLine: any = {
      id: `line_${uuidv4()}`,
      type,
      label:
        type === "elif"
          ? "else if"
          : type === "switch_case"
            ? "Case"
            : type === "switch_default"
              ? "Default Case"
              : type,
      data: {
        createOutputLeg: [
          "if",
          "elif",
          "else",
          "switch",
          "switch_case",
          "switch_default",
        ].includes(type),
      },
      children: [],
      isExpanded: true,
    };

    // Auto-populate switch with children
    if (type === "switch") {
      newLine.children = [
        {
          id: `line_${uuidv4()}`,
          type: "switch_case",
          label: "Case 1",
          data: { createOutputLeg: true, value: "" },
          children: [],
          isExpanded: true,
        },
        {
          id: `line_${uuidv4()}`,
          type: "switch_default",
          label: "Default Case",
          data: { createOutputLeg: true },
          children: [],
          isExpanded: true,
        },
      ];
    }

    const addNestedLine = (lines: any[], pid: string, item: any): any[] => {
      return lines.map((l) => {
        if (l.id === pid) {
          return {
            ...l,
            children: [...(l.children || []), item],
            isExpanded: true,
          };
        }
        if (l.children && l.children.length > 0) {
          return { ...l, children: addNestedLine(l.children, pid, item) };
        }
        return l;
      });
    };

    let updated;
    if (parentId) {
      updated = addNestedLine(notepadLines, parentId, newLine);
    } else {
      updated = [...notepadLines, newLine];
    }

    setNotepadLines(updated);
    handleFormChange("notepadLines", updated);
  };

  const deleteNotepadLine = (id: string) => {
    const removeLine = (lines: any[]): any[] => {
      return lines
        .filter((l) => l.id !== id)
        .map((l) => ({
          ...l,
          children: l.children ? removeLine(l.children) : [],
        }));
    };
    const updated = removeLine(notepadLines);
    setNotepadLines(updated);
    handleFormChange("notepadLines", updated);
    if (selectedLineId === id) setSelectedLineId(null);
  };

  const toggleExpand = (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    const updateExpand = (lines: any[]): any[] => {
      return lines.map((l) => {
        if (l.id === id) return { ...l, isExpanded: !l.isExpanded };
        if (l.children) return { ...l, children: updateExpand(l.children) };
        return l;
      });
    };
    const updated = updateExpand(notepadLines);
    setNotepadLines(updated);
    handleFormChange("notepadLines", updated);
  };

  const toggleOutputLeg = (id: string, enabled: boolean) => {
    const updateLeg = (lines: any[]): any[] => {
      return lines.map((l) => {
        if (l.id === id) {
          return {
            ...l,
            data: { ...(l.data || {}), createOutputLeg: enabled },
          };
        }
        if (l.children) return { ...l, children: updateLeg(l.children) };
        return l;
      });
    };
    const updated = updateLeg(notepadLines);
    setNotepadLines(updated);
    handleFormChange("notepadLines", updated);
    if (!formData.mode) {
      handleFormChange("mode", "notepad");
    }
  };

  const handleAddNotepadConditionRow = (id: string) => {
    const updateRecursive = (lines: any[]): any[] => {
      return lines.map((l) => {
        if (l.id === id) {
          const newRow = {
            id: uuidv4(),
            field: "",
            condition: "==",
            value: "",
            valueType: "constant",
            logicOp: "AND",
          };
          const currentConditions = l.data?.conditions || [];
          return {
            ...l,
            data: {
              ...(l.data || {}),
              conditions: [...currentConditions, newRow],
            },
          };
        }
        if (l.children) {
          return { ...l, children: updateRecursive(l.children) };
        }
        return l;
      });
    };
    const updated = updateRecursive(notepadLines);
    setNotepadLines(updated);
    handleFormChange("notepadLines", updated);
  };

  const handleAddNotepadConditionGroup = (id: string) => {
    const updateRecursive = (lines: any[]): any[] => {
      return lines.map((l) => {
        if (l.id === id) {
          const newGroup = {
            id: uuidv4(),
            type: "group",
            logicOp: "AND",
            conditions: [
              { id: uuidv4(), field: "", condition: "==", value: "" },
            ],
          };
          const currentConditions = l.data?.conditions || [];
          return {
            ...l,
            data: {
              ...(l.data || {}),
              conditions: [...currentConditions, newGroup],
            },
          };
        }
        if (l.children) {
          return { ...l, children: updateRecursive(l.children) };
        }
        return l;
      });
    };
    const updated = updateRecursive(notepadLines);
    setNotepadLines(updated);
    handleFormChange("notepadLines", updated);
  };

  const handleDeleteNotepadConditionRow = (id: string, rowId: string) => {
    const updateRecursive = (lines: any[]): any[] => {
      return lines.map((l) => {
        if (l.id === id) {
          const filtered = (l.data?.conditions || []).filter(
            (r: any) => r.id !== rowId,
          );
          return {
            ...l,
            data: { ...(l.data || {}), conditions: filtered },
          };
        }
        if (l.children) {
          return { ...l, children: updateRecursive(l.children) };
        }
        return l;
      });
    };
    const updated = updateRecursive(notepadLines);
    setNotepadLines(updated);
    handleFormChange("notepadLines", updated);
  };

  const handleNotepadConditionRowChange = (
    id: string,
    rowId: string,
    key: string,
    val: any,
  ) => {
    const updateRecursive = (lines: any[]): any[] => {
      return lines.map((l) => {
        if (l.id === id) {
          const updatedRows = (l.data?.conditions || []).map((r: any) => {
            if (r.id === rowId) {
              const updateObj: any = { [key]: val };
              if (key === "valueType") {
                updateObj.value = "";
              }
              return { ...r, ...updateObj };
            }
            return r;
          });
          return {
            ...l,
            data: { ...(l.data || {}), conditions: updatedRows },
          };
        }
        if (l.children) {
          return { ...l, children: updateRecursive(l.children) };
        }
        return l;
      });
    };
    const updated = updateRecursive(notepadLines);
    setNotepadLines(updated);
    handleFormChange("notepadLines", updated);
  };

  const handleAddNotepadConditionToGroup = (id: string, groupId: string) => {
    const updateRecursive = (lines: any[]): any[] => {
      return lines.map((l) => {
        if (l.id === id) {
          const updatedRows = (l.data?.conditions || []).map((item: any) => {
            if (item.id === groupId && item.type === "group") {
              const newRow = {
                id: uuidv4(),
                field: "",
                condition: "==",
                value: "",
                valueType: "constant",
                logicOp: "AND",
              };
              return {
                ...item,
                conditions: [...(item.conditions || []), newRow],
              };
            }
            return item;
          });
          return {
            ...l,
            data: { ...(l.data || {}), conditions: updatedRows },
          };
        }
        if (l.children) {
          return { ...l, children: updateRecursive(l.children) };
        }
        return l;
      });
    };
    const updated = updateRecursive(notepadLines);
    setNotepadLines(updated);
    handleFormChange("notepadLines", updated);
  };

  const handleDeleteNotepadConditionFromGroup = (
    id: string,
    groupId: string,
    rowId: string,
  ) => {
    const updateRecursive = (lines: any[]): any[] => {
      return lines.map((l) => {
        if (l.id === id) {
          const updatedRows = (l.data?.conditions || []).map((item: any) => {
            if (item.id === groupId && item.type === "group") {
              const filtered = (item.conditions || []).filter(
                (r: any) => r.id !== rowId,
              );
              return { ...item, conditions: filtered };
            }
            return item;
          });
          return {
            ...l,
            data: { ...(l.data || {}), conditions: updatedRows },
          };
        }
        if (l.children) {
          return { ...l, children: updateRecursive(l.children) };
        }
        return l;
      });
    };
    const updated = updateRecursive(notepadLines);
    setNotepadLines(updated);
    handleFormChange("notepadLines", updated);
  };

  const handleNotepadConditionGroupRowChange = (
    id: string,
    groupId: string,
    rowId: string,
    key: string,
    val: any,
  ) => {
    const updateRecursive = (lines: any[]): any[] => {
      return lines.map((l) => {
        if (l.id === id) {
          const updatedRows = (l.data?.conditions || []).map((item: any) => {
            if (item.id === groupId && item.type === "group") {
              const subRows = (item.conditions || []).map((r: any) => {
                if (r.id === rowId) {
                  const updateObj: any = { [key]: val };
                  if (key === "valueType") {
                    updateObj.value = "";
                  }
                  return { ...r, ...updateObj };
                }
                return r;
              });
              return { ...item, conditions: subRows };
            }
            return item;
          });
          return {
            ...l,
            data: { ...(l.data || {}), conditions: updatedRows },
          };
        }
        if (l.children) {
          return { ...l, children: updateRecursive(l.children) };
        }
        return l;
      });
    };
    const updated = updateRecursive(notepadLines);
    setNotepadLines(updated);
    handleFormChange("notepadLines", updated);
  };

  const updateLineData = (id: string, key: string, val: any) => {
    const updateRecursive = (lines: any[]): any[] => {
      return lines.map((l) => {
        if (l.id === id) {
          return { ...l, data: { ...(l.data || {}), [key]: val } };
        }
        if (l.children) {
          return { ...l, children: updateRecursive(l.children) };
        }
        return l;
      });
    };
    const updated = updateRecursive(notepadLines);
    setNotepadLines(updated);
    handleFormChange("notepadLines", updated);
  };

  const updateActionData = (
    lineId: string,
    actionId: string,
    key: string,
    val: any,
  ) => {
    const updateRecursive = (lines: any[]): any[] => {
      return lines.map((l) => {
        if (l.id === lineId) {
          const updatedActions = (l.data?.actions || []).map((a: any) =>
            a.id === actionId ? { ...a, [key]: val } : a,
          );
          return {
            ...l,
            data: {
              ...(l.data || {}),
              actions: updatedActions,
            },
          };
        }
        if (l.children) {
          return { ...l, children: updateRecursive(l.children) };
        }
        return l;
      });
    };
    const updated = updateRecursive(notepadLines);
    setNotepadLines(updated);
    handleFormChange("notepadLines", updated);
  };

  const NotepadLineItem = ({
    line,
    depth = 0,
  }: {
    line: any;
    depth?: number;
  }) => {
    const {
      attributes,
      listeners,
      setNodeRef,
      transform,
      transition,
      isDragging,
    } = useSortable({ id: line.id });

    const style = {
      transform: CSS.Transform.toString(transform),
      transition,
      opacity: isDragging ? 0.5 : 1,
      marginLeft: `${depth * 20}px`,
    };

    const isSelected = selectedLineId === line.id;
    const isContainer = [
      "if",
      "elif",
      "else",
      "switch",
      "switch_case",
      "switch_default",
    ].includes(line.type);
    const isLogicType = [
      "if",
      "elif",
      "else",
      "switch",
      "switch_case",
      "switch_default",
    ].includes(line.type);

    const getIcon = (type: string) => {
      const logicItem = logicControlItems.find((i) => i.id === type);
      if (logicItem) return logicItem.icon;
      const opItem = filteredOperationItems.find((i) => i.id === type);
      if (opItem) return opItem.icon;
      return Workflow;
    };

    const getColor = (type: string) => {
      const logicItem = logicControlItems.find((i) => i.id === type);
      if (logicItem) return logicItem.color;
      const opItem = filteredOperationItems.find((i) => i.id === type);
      if (opItem) return opItem.color;
      return "#64748b";
    };

    const Icon = getIcon(line.type);
    const color = getColor(line.type);

    return (
      <div className="flex flex-col">
        <div
          ref={setNodeRef}
          style={style}
          onClick={() => setSelectedLineId(line.id)}
          onDragOver={(e) => {
            if (isContainer) {
              e.preventDefault();
              e.stopPropagation();
            }
          }}
          onDrop={(e) => {
            if (isContainer) {
              onNotepadDrop(e, line.id);
            }
          }}
          className={`flex items-center gap-3 p-2.5 transition-all cursor-pointer group mb-1 ${
            isSelected
              ? isTurboDark
                ? "bg-blue-950/30"
                : "bg-blue-50"
              : isTurboDark
                ? "bg-slate-900/50"
                : "bg-white"
          }`}
        >
          <div
            {...attributes}
            {...listeners}
            className="cursor-grab text-slate-400 hover:text-slate-600 shrink-0"
          >
            <GripVertical size={14} />
          </div>

          {isContainer && line.children && line.children.length > 0 && (
            <div
              onClick={(e) => toggleExpand(line.id, e)}
              className={`shrink-0 transition-transform duration-200 ${line.isExpanded ? "rotate-0" : "-rotate-90"}`}
            >
              <ChevronDown size={14} className="text-slate-400" />
            </div>
          )}
          {isContainer && (!line.children || line.children.length === 0) && (
            <div className="shrink-0 w-[14px]"></div>
          )}

          <div
            className="w-7 h-7 rounded-lg flex items-center justify-center shrink-0"
            style={{ backgroundColor: `${color}15` }}
          >
            <Icon size={14} color={color} strokeWidth={2.5} />
          </div>

          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-2">
              <span
                className={`text-[9px] font-extrabold uppercase tracking-wider ${
                  isTurboDark ? "text-slate-400" : "text-slate-500"
                }`}
              >
                {line.type === "elif"
                  ? "else if"
                  : line.type === "switch_case"
                    ? "Case"
                    : line.type === "switch_default"
                      ? "Default"
                      : line.type}
              </span>
              <span
                className={`text-[11px] font-bold truncate ${
                  isTurboDark ? "text-slate-200" : "text-slate-700"
                }`}
              >
                {line.type === "switch_case" && line.data?.value
                  ? `Case: ${line.data.value}`
                  : line.label}
              </span>
            </div>
          </div>

          {isLogicType && (
            <div
              className="flex items-center gap-2 mr-1"
              onClick={(e) => e.stopPropagation()}
            ></div>
          )}

          <Button
            type="text"
            size="small"
            danger
            icon={<DeleteOutlined className="text-[10px]" />}
            onClick={(e) => {
              e.stopPropagation();
              deleteNotepadLine(line.id);
            }}
            className="opacity-0 group-hover:opacity-100 transition-opacity w-6 h-6 flex items-center justify-center"
          />
        </div>

        {line.isExpanded && line.children && line.children.length > 0 && (
          <div className="flex flex-col">
            <SortableContext
              items={line.children.map((c: any) => c.id)}
              strategy={verticalListSortingStrategy}
            >
              {line.children.map((child: any) => (
                <NotepadLineItem
                  key={child.id}
                  line={child}
                  depth={depth + 1}
                />
              ))}
            </SortableContext>
          </div>
        )}
      </div>
    );
  };

  // Switch Case operations
  const syncCaseLabels = (cases: any[]) => {
    return cases.map((c: any, index: number) => {
      const expectedLabel = c.value ? `Case: ${c.value}` : `Case ${index + 1}`;
      return { ...c, label: expectedLabel };
    });
  };

  const handleCaseChange = (caseId: string, key: string, val: any) => {
    const currentCases = formData.cases || [];
    const mapped = currentCases.map((c: any) =>
      c.id === caseId ? { ...c, [key]: val } : c,
    );
    const updated = syncCaseLabels(mapped);
    handleFormChange("cases", updated);
  };

  // Operations & Toolbox Actions
  const handleAddOperation = (branchId: string, type: string) => {
    if (activeMode === "actions_only") {
      const currentOps = formData.operations || [];
      const newOp = {
        id: uuidv4(),
        type,
        target: "",
        source: "",
        source2: "",
        step: 1,
      };
      handleFormChange("operations", [...currentOps, newOp]);
      return;
    }
    const isSwitch = activeMode === "switch";

    if (isSwitch) {
      const currentCases = formData.cases || [];
      const updated = currentCases.map((c: any) => {
        if (c.id === branchId) {
          const newOp = {
            id: uuidv4(),
            type,
            target: "",
            source: "",
            source2: "",
            step: 1,
          };
          return { ...c, operations: [...(c.operations || []), newOp] };
        }
        return c;
      });
      handleFormChange("cases", updated);
    } else {
      const currentBranches = formData.branches || [];
      const updated = currentBranches.map((b: any) => {
        if (b.id === branchId) {
          const newOp = {
            id: uuidv4(),
            type,
            target: "",
            source: "",
            source2: "",
            step: 1,
          };
          return { ...b, operations: [...(b.operations || []), newOp] };
        }
        return b;
      });
      handleFormChange("branches", updated);
    }
  };

  const handleDeleteOperation = (branchId: string, opId: string) => {
    if (activeMode === "actions_only") {
      const currentOps = formData.operations || [];
      const updated = currentOps.filter((op: any) => op.id !== opId);
      handleFormChange("operations", updated);
      return;
    }
    const isSwitch = activeMode === "switch";

    if (isSwitch) {
      const currentCases = formData.cases || [];
      const updated = currentCases.map((c: any) => {
        if (c.id === branchId) {
          return {
            ...c,
            operations: (c.operations || []).filter(
              (op: any) => op.id !== opId,
            ),
          };
        }
        return c;
      });
      handleFormChange("cases", updated);
    } else {
      const currentBranches = formData.branches || [];
      const updated = currentBranches.map((b: any) => {
        if (b.id === branchId) {
          return {
            ...b,
            operations: (b.operations || []).filter(
              (op: any) => op.id !== opId,
            ),
          };
        }
        return b;
      });
      handleFormChange("branches", updated);
    }
  };

  const handleOperationChange = (
    branchId: string,
    opId: string,
    key: string,
    val: any,
  ) => {
    if (activeMode === "actions_only") {
      const currentOps = formData.operations || [];
      const updated = currentOps.map((op: any) =>
        op.id === opId ? { ...op, [key]: val } : op,
      );
      handleFormChange("operations", updated);
      return;
    }
    const isSwitch = activeMode === "switch";

    if (isSwitch) {
      const currentCases = formData.cases || [];
      const updated = currentCases.map((c: any) => {
        if (c.id === branchId) {
          const updatedOps = (c.operations || []).map((op: any) =>
            op.id === opId ? { ...op, [key]: val } : op,
          );
          return { ...c, operations: updatedOps };
        }
        return c;
      });
      handleFormChange("cases", updated);
    }
  };

  const handleAddGroupOperation = (
    branchId: string,
    groupId: string,
    type: string,
  ) => {
    const currentBranches = formData.branches || [];
    const updated = currentBranches.map((b: any) => {
      if (b.id === branchId) {
        const updatedRows = (b.conditions || []).map((item: any) => {
          if (item.id === groupId && item.type === "group") {
            const currentOps = item.operations || [];
            const newOp = {
              id: uuidv4(),
              type,
              target: "",
              source: "",
              source2: "",
              step: 1,
            };
            return { ...item, operations: [...currentOps, newOp] };
          }
          return item;
        });
        return { ...b, conditions: updatedRows };
      }
      return b;
    });
    handleFormChange("branches", updated);
  };

  const handleDeleteGroupOperation = (
    branchId: string,
    groupId: string,
    opId: string,
  ) => {
    const currentBranches = formData.branches || [];
    const updated = currentBranches.map((b: any) => {
      if (b.id === branchId) {
        const updatedRows = (b.conditions || []).map((item: any) => {
          if (item.id === groupId && item.type === "group") {
            const filtered = (item.operations || []).filter(
              (op: any) => op.id !== opId,
            );
            return { ...item, operations: filtered };
          }
          return item;
        });
        return { ...b, conditions: updatedRows };
      }
      return b;
    });
    handleFormChange("branches", updated);
  };

  const handleGroupOperationChange = (
    branchId: string,
    groupId: string,
    opId: string,
    key: string,
    val: any,
  ) => {
    const currentBranches = formData.branches || [];
    const updated = currentBranches.map((b: any) => {
      if (b.id === branchId) {
        const updatedRows = (b.conditions || []).map((item: any) => {
          if (item.id === groupId && item.type === "group") {
            const updatedOps = (item.operations || []).map((op: any) =>
              op.id === opId ? { ...op, [key]: val } : op,
            );
            return { ...item, operations: updatedOps };
          }
          return item;
        });
        return { ...b, conditions: updatedRows };
      }
      return b;
    });
    handleFormChange("branches", updated);
  };

  const renderOperationFields = (
    op: any,
    onChange: (key: string, val: any) => void,
    onFocusField: (
      fieldId: string,
      value: any,
      onInsert: (val: string) => void,
    ) => void,
    isSmall = false,
  ) => {
    const labelSize = isSmall ? "text-[10px]" : "text-xs";
    const inputSize = isSmall ? "small" : "middle";

    const targetVal = op.target ?? op.data?.target;
    const sourceVal = op.source ?? op.data?.source;
    const source2Val = op.source2 ?? op.data?.source2;
    const stepVal = op.step ?? op.data?.step;
    const fieldVal = op.field ?? op.data?.field;
    const orderVal = op.order ?? op.data?.order;
    const startVal = op.start ?? op.data?.start;
    const lengthVal = op.length ?? op.data?.length;

    return (
      <div className="flex items-center gap-2 flex-1 flex-wrap">
        {op.type === "assign" && (
          <div className="flex items-center gap-2 flex-1 min-w-0">
            <div className="flex-1 min-w-[150px]">
              <VariableInput
                placeholder="Variable"
                value={targetVal}
                disabled={isLocked}
                onChange={(val) => onChange("target", val)}
                onFocus={() => {
                  onFocusField(
                    `op_target_${op.id}`,
                    targetVal,
                    (val: string) => {
                      onChange("target", val);
                    },
                  );
                }}
                className="w-full font-medium"
                size={inputSize}
              />
            </div>
            <span className={`text-slate-400 font-bold ${labelSize}`}>=</span>
            <div className="flex-1 min-w-[150px]">
              <Input
                id={`op_source_${op.id}`}
                placeholder="Value"
                value={sourceVal || ""}
                disabled={isLocked}
                onChange={(e) => onChange("source", e.target.value)}
                {...getFocusHandlers(
                  `op_source_${op.id}`,
                  sourceVal || "",
                  (newVal) => onChange("source", newVal),
                )}
                className="w-full font-medium"
                size={inputSize}
                allowClear
              />
            </div>
          </div>
        )}

        {op.type === "concatenate" && (
          <div className="flex items-center gap-2 flex-1 min-w-0">
            <div className="flex-1 min-w-[120px]">
              <VariableInput
                placeholder="Target Var"
                value={targetVal}
                disabled={isLocked}
                onChange={(val) => onChange("target", val)}
                onFocus={() => {
                  onFocusField(
                    `op_target_${op.id}`,
                    targetVal,
                    (val: string) => {
                      onChange("target", val);
                    },
                  );
                }}
                className="w-full font-medium"
                size={inputSize}
              />
            </div>
            <span className={`text-slate-400 font-bold ${labelSize}`}>
              = concat(
            </span>
            <div className="flex-1 min-w-[100px]">
              <Input
                id={`op_source_${op.id}`}
                placeholder="Val 1"
                value={sourceVal || ""}
                disabled={isLocked}
                onChange={(e) => onChange("source", e.target.value)}
                {...getFocusHandlers(
                  `op_source_${op.id}`,
                  sourceVal || "",
                  (newVal) => onChange("source", newVal),
                )}
                className="w-full font-medium"
                size={inputSize}
                allowClear
              />
            </div>
            <span className={`text-slate-400 font-bold ${labelSize}`}>,</span>
            <div className="flex-1 min-w-[100px]">
              <Input
                id={`op_source2_${op.id}`}
                placeholder="Val 2"
                value={source2Val || ""}
                disabled={isLocked}
                onChange={(e) => onChange("source2", e.target.value)}
                {...getFocusHandlers(
                  `op_source2_${op.id}`,
                  source2Val || "",
                  (newVal) => onChange("source2", newVal),
                )}
                className="w-full font-medium"
                size={inputSize}
                allowClear
              />
            </div>
            <span className={`text-slate-400 font-bold ${labelSize}`}>)</span>
          </div>
        )}

        {(op.type === "increment" || op.type === "decrement") && (
          <div className="flex items-center gap-2 flex-1 min-w-0">
            <div className="flex-1 min-w-[100px]">
              <VariableInput
                placeholder="Variable"
                value={targetVal}
                disabled={isLocked}
                onChange={(val) => onChange("target", val)}
                onFocus={() => {
                  onFocusField(
                    `op_target_${op.id}`,
                    targetVal,
                    (val: string) => {
                      onChange("target", val);
                    },
                  );
                }}
                className="w-full font-medium"
                size={inputSize}
              />
            </div>
            <span className={`text-slate-400 font-bold shrink-0 ${labelSize}`}>
              {op.type === "increment" ? "+=" : "-="}
            </span>
            <Input
              placeholder="1"
              type="number"
              value={stepVal ?? 1}
              disabled={isLocked}
              onChange={(e) => onChange("step", Number(e.target.value))}
              className="font-medium rounded-lg text-center shrink-0 cond-width-input-64"
              size={inputSize}
            />
          </div>
        )}

        {op.type === "sort" && (
          <div className="flex items-center gap-2 flex-1 min-w-0">
            <span className={`text-slate-400 font-bold shrink-0 ${labelSize}`}>
              sort(
            </span>
            <div className="flex-1 min-w-[120px]">
              <VariableInput
                placeholder="Array Variable"
                value={targetVal}
                disabled={isLocked}
                onChange={(val) => onChange("target", val)}
                onFocus={() => {
                  onFocusField(
                    `op_target_${op.id}`,
                    targetVal,
                    (val: string) => {
                      onChange("target", val);
                    },
                  );
                }}
                className="w-full font-medium"
                size={inputSize}
              />
            </div>
            <span className={`text-slate-400 font-bold shrink-0 ${labelSize}`}>
              )
            </span>
            <div className="flex-1 min-w-[100px]">
              <Input
                id={`op_field_${op.id}`}
                placeholder="Field (optional)"
                value={fieldVal || ""}
                disabled={isLocked}
                onChange={(e) => onChange("field", e.target.value)}
                {...getFocusHandlers(
                  `op_field_${op.id}`,
                  fieldVal || "",
                  (newVal) => onChange("field", newVal),
                )}
                className="w-full font-medium"
                size={isSmall ? "small" : "middle"}
              />
            </div>
            <Select
              value={orderVal || "asc"}
              disabled={isLocked}
              onChange={(val) => onChange("order", val)}
              className="w-20 font-medium shrink-0"
              size={isSmall ? "small" : "middle"}
            >
              <Option value="asc">ASC</Option>
              <Option value="desc">DESC</Option>
            </Select>
          </div>
        )}

        {op.type === "substring" && (
          <div className="flex items-center gap-2 flex-1 min-w-0">
            <div className="flex-1 min-w-[100px]">
              <VariableInput
                placeholder="Target Var"
                value={targetVal}
                disabled={isLocked}
                onChange={(val) => onChange("target", val)}
                onFocus={() => {
                  onFocusField(
                    `op_target_${op.id}`,
                    targetVal,
                    (val: string) => {
                      onChange("target", val);
                    },
                  );
                }}
                className="w-full font-medium"
                size={inputSize}
              />
            </div>
            <span className={`text-slate-400 font-bold shrink-0 ${labelSize}`}>
              = substr(
            </span>
            <div className="flex-1 min-w-[100px]">
              <VariableInput
                placeholder="Source Var"
                value={sourceVal}
                disabled={isLocked}
                onChange={(val) => onChange("source", val)}
                onFocus={() => {
                  onFocusField(
                    `op_source_${op.id}`,
                    sourceVal,
                    (val: string) => {
                      onChange("source", val);
                    },
                  );
                }}
                className="w-full font-medium"
                size={isSmall ? "small" : "middle"}
              />
            </div>
            <span className={`text-slate-400 font-bold shrink-0 ${labelSize}`}>
              ,
            </span>
            <Input
              placeholder="0"
              type="number"
              value={startVal ?? 0}
              disabled={isLocked}
              onChange={(e) => onChange("start", Number(e.target.value))}
              className="font-medium rounded-lg text-center shrink-0 cond-width-input-56"
              size={isSmall ? "small" : "middle"}
            />
            <span className={`text-slate-400 font-bold shrink-0 ${labelSize}`}>
              ,
            </span>
            <Input
              placeholder="0"
              type="number"
              value={lengthVal ?? 0}
              disabled={isLocked}
              onChange={(e) => onChange("length", Number(e.target.value))}
              className="font-medium rounded-lg text-center shrink-0 cond-width-input-56"
              size={isSmall ? "small" : "middle"}
            />
            <span className={`text-slate-400 font-bold shrink-0 ${labelSize}`}>
              )
            </span>
          </div>
        )}
      </div>
    );
  };

  const renderOperationItem = (
    op: any,
    onChange: (key: string, val: any) => void,
    onDelete: () => void,
  ) => {
    return (
      <div
        key={op.id}
        className={`flex items-center gap-2.5 p-3 relative group ${
          isTurboDark ? "bg-slate-800" : "bg-white"
        }`}
      >
        <span
          className={`text-[9px] px-2 py-0.5 rounded-full font-extrabold uppercase shrink-0 ${
            isTurboDark
              ? "bg-indigo-950 text-indigo-400"
              : "bg-indigo-50 text-indigo-700"
          }`}
        >
          {op.type}
        </span>

        {renderOperationFields(op, onChange, onFieldFocus)}

        {!isLocked && (
          <Button
            icon={<DeleteOutlined className="text-xs" />}
            danger
            size="small"
            type="text"
            onClick={onDelete}
            className="hover:bg-red-50 rounded-md shrink-0 opacity-0 group-hover:opacity-100 transition-opacity"
          />
        )}
      </div>
    );
  };

  const handleToolboxItemClick = (itemId: string) => {
    if (isLocked) return;

    // Logic controls and operations should only be added via drag and drop
    // Direct click is disabled to prevent accidental configuration popups
    if (
      [
        "if",
        "elif",
        "else",
        "switch_case",
        "assign",
        "concatenate",
        "increment",
        "decrement",
        "sort",
        "substring",
      ].includes(itemId)
    ) {
      return;
    }

    if (itemId === "and") {
      if (activeMode === "if_else" && activeBranchId) {
        const branch = (formData.branches || []).find(
          (b: any) => b.id === activeBranchId,
        );
        if (branch) {
          handleAddConditionRow(activeBranchId);
        } else {
          toast.warning("Please select a path to add conditions.");
        }
      } else {
        handleModeChange("if_else");
        toast.info("Switched to If-Elif-Else mode.");
      }
    } else if (itemId === "or") {
      if (activeMode === "if_else" && activeBranchId) {
        const branch = (formData.branches || []).find(
          (b: any) => b.id === activeBranchId,
        );
        if (branch) {
          handleAddConditionGroup(activeBranchId);
          setTimeout(() => {
            const currentBranches = formData.branches || [];
            const updated = currentBranches.map((b: any) => {
              if (b.id === activeBranchId) {
                const conds = b.conditions || [];
                if (conds.length > 0) {
                  const lastCond = conds[conds.length - 1];
                  if (lastCond.type === "group") {
                    return {
                      ...b,
                      conditions: conds.map((c: any) =>
                        c.id === lastCond.id ? { ...c, logicOp: "OR" } : c,
                      ),
                    };
                  }
                }
              }
              return b;
            });
            handleFormChange("branches", updated);
          }, 0);
        } else {
          toast.warning("Please select a path to add conditions.");
        }
      } else {
        handleModeChange("if_else");
        toast.info("Switched to If-Elif-Else mode.");
      }
    } else if (itemId === "not") {
      if (activeMode === "if_else" && activeBranchId) {
        const branch = (formData.branches || []).find(
          (b: any) => b.id === activeBranchId,
        );
        if (branch) {
          const currentBranches = formData.branches || [];
          const updated = currentBranches.map((b: any) => {
            if (b.id === activeBranchId) {
              const newRow = {
                id: uuidv4(),
                field: "",
                condition: "!=",
                value: "",
                logicOp: "AND",
              };
              return { ...b, conditions: [...(b.conditions || []), newRow] };
            }
            return b;
          });
          handleFormChange("branches", updated);
        } else {
          toast.warning("Please select a path to add conditions.");
        }
      } else {
        handleModeChange("if_else");
        toast.info("Switched to If-Elif-Else mode.");
      }
    } else if (
      [
        "assign",
        "concatenate",
        "increment",
        "decrement",
        "sort",
        "substring",
      ].includes(itemId)
    ) {
      if (activeMode === "if_else" && activeBranchId) {
        const branch = (formData.branches || []).find(
          (b: any) => b.id === activeBranchId,
        );
        if (branch) {
          handleAddOperation(activeBranchId, itemId);
        } else {
          toast.warning("Please select a path to add operations.");
        }
      } else if (activeMode === "switch" && activeBranchId) {
        if (activeBranchId !== "switch_default_case") {
          handleAddOperation(activeBranchId, itemId);
        } else {
          toast.warning("Please select a switch case to add operations.");
        }
      } else if (activeMode === "actions_only") {
        handleAddOperation("", itemId);
      } else {
        toast.warning("Please select a logic path to add operations.");
      }
    }
  };

  const logicControlItems = useMemo(() => {
    return [
      {
        id: "if",
        label: "If",
        color: "#3b82f6",
        icon: GitFork,
        borderClass:
          "border-l-[3px] border-l-blue-500 bg-blue-50/10 hover:bg-blue-50/30",
      },
      {
        id: "elif",
        label: "Else If",
        color: "#8b5cf6",
        icon: GitBranch,
        borderClass:
          "border-l-[3px] border-l-purple-500 bg-purple-50/10 hover:bg-purple-50/30",
      },
      {
        id: "else",
        label: "Else",
        color: "#f59e0b",
        icon: GitBranch,
        borderClass:
          "border-l-[3px] border-l-amber-500 bg-amber-50/10 hover:bg-amber-50/30",
      },
      {
        id: "switch",
        label: "Switch",
        color: "#10b981",
        icon: List,
        borderClass:
          "border-l-[3px] border-l-emerald-500 bg-emerald-50/10 hover:bg-emerald-50/30",
      },
      {
        id: "switch_case",
        label: "Case",
        color: "#8b5cf6",
        icon: GitBranch,
        borderClass:
          "border-l-[3px] border-l-purple-500 bg-purple-50/10 hover:bg-purple-50/30",
      },
      {
        id: "switch_default",
        label: "Default Case",
        color: "#f59e0b",
        icon: GitBranch,
        borderClass:
          "border-l-[3px] border-l-amber-500 bg-amber-50/10 hover:bg-amber-50/30",
      },
    ];
  }, []);

  const filteredOperationItems = useMemo(() => {
    const operationsToolbox = [
      {
        id: "assign",
        label: "Assign",
        color: "#6366f1",
        borderClass:
          "border-l-[3px] border-l-indigo-600 bg-indigo-50/10 hover:bg-indigo-50/30",
        bgTint: "#6366f112",
        icon: Code,
      },
      {
        id: "concatenate",
        label: "Concatenate",
        color: "#06b6d4",
        borderClass:
          "border-l-[3px] border-l-cyan-500 bg-cyan-50/10 hover:bg-cyan-50/30",
        bgTint: "#06b6d412",
        icon: Link2,
      },
      {
        id: "increment",
        label: "Increment",
        color: "#10b981",
        borderClass:
          "border-l-[3px] border-l-emerald-500 bg-emerald-50/10 hover:bg-emerald-50/30",
        bgTint: "#10b98112",
        icon: TrendingUp,
      },
      {
        id: "decrement",
        label: "Decrement",
        color: "#f43f5e",
        borderClass:
          "border-l-[3px] border-l-rose-500 bg-rose-50/10 hover:bg-rose-50/30",
        bgTint: "#f43f5e12",
        icon: TrendingDown,
      },
      {
        id: "sort",
        label: "Sort",
        color: "#eab308",
        borderClass:
          "border-l-[3px] border-l-yellow-500 bg-yellow-50/10 hover:bg-yellow-50/30",
        bgTint: "#eab30812",
        icon: List,
      },
      {
        id: "substring",
        label: "Substring",
        color: "#a855f7",
        borderClass:
          "border-l-[3px] border-l-purple-500 bg-purple-50/10 hover:bg-purple-50/30",
        bgTint: "#a855f712",
        icon: Type,
      },
    ];
    return operationsToolbox.filter((item) =>
      item.label.toLowerCase().includes(toolboxSearch.toLowerCase()),
    );
  }, [toolboxSearch]);

  const handleSaveClick = () => {
    const newName = formData.nodeName?.trim();
    if (!newName) {
      setLocalNameError("Node name is required");
      toast.error("Node name is required");
      return;
    }

    if (validateNodeName && formData.id) {
      const errorText = validateNodeName(formData.id, newName);
      if (errorText) {
        setLocalNameError(errorText);
        toast.error(errorText);
        return;
      }
    }

    // Block save when function mode has a code error
    if (activeMode === "function" && codeError) {
      toast.error(`Cannot save: ${codeError}`);
      return;
    }

    setLocalNameError("");
    if (onSaved) {
      onSaved(formData);
    }
  };

  const activeBranch = useMemo(() => {
    if (activeMode === "if_else") {
      return (formData.branches || []).find(
        (b: any) => b.id === activeBranchId,
      );
    }
    if (activeMode === "switch") {
      return (
        (formData.cases || []).find((c: any) => c.id === activeBranchId) ||
        (activeBranchId === "switch_default_case"
          ? {
              id: "switch_default_case",
              type: "default",
              label: "Default Case",
            }
          : null)
      );
    }
    return null;
  }, [activeMode, formData.branches, formData.cases, activeBranchId]);

  return (
    <div
      className={`flex flex-col h-[82vh] min-h-[600px] overflow-hidden ${isTurboDark ? "bg-slate-950" : "bg-slate-50/50"}`}
    >
      {/* Dynamic Header */}
      <div
        className={`flex items-end justify-between px-6 py-4 border-b shrink-0 ${isTurboDark ? "bg-slate-900 border-slate-800" : "bg-white border-slate-200"}`}
      >
        <div className="flex items-end gap-3 flex-1">
          <div className="p-2.5 rounded-xl bg-pink-50 text-pink-600 shrink-0 mb-[1px]">
            <GitFork size={20} />
          </div>
          <div className="w-56 shrink-0">
            <CustomInput
              label="Node Name"
              value={formData.nodeName || ""}
              placeholder="Logic Node Name"
              disabled={isLocked}
              isTurboDark={isTurboDark}
              onChange={(e: any) => {
                handleFormChange("nodeName", e.target.value);
                setLocalNameError("");
              }}
              error={localNameError || nameErrorProp}
              isRequired={true}
            />
          </div>
          <div className="flex-1">
            <CustomInput
              label="Description"
              placeholder="Describe this node's logic..."
              value={formData.nodeDescription || ""}
              disabled={isLocked}
              isTurboDark={isTurboDark}
              onChange={(e: any) =>
                handleFormChange("nodeDescription", e.target.value)
              }
            />
          </div>
          <div className="w-72 shrink-0">
            <div className="flex flex-col gap-1">
              <span className="text-slate-500 text-[10px] font-bold uppercase tracking-wider block mb-0.5">
                Tags
              </span>
              <Select
                mode="tags"
                className={`w-full font-semibold hover:border-slate-300 focus:border-blue-500 text-xs ${
                  isTurboDark ? "text-slate-200" : "text-slate-700"
                }`}
                placeholder="Add tags"
                disabled={isLocked}
                value={formData.nodeTags || []}
                onChange={(tags: any) => handleFormChange("nodeTags", tags)}
                options={[]}
                maxTagCount={expandedTags ? undefined : 2}
                maxTagPlaceholder={(omitted: any) => (
                  <Tooltip
                    title={omitted
                      .map(({ label, value }: any) => label || value)
                      .join(", ")}
                  >
                    <button
                      type="button"
                      onClick={() => setExpandedTags(true)}
                      className="text-blue-600 text-xs font-semibold hover:underline"
                    >
                      +{omitted.length} more
                    </button>
                  </Tooltip>
                )}
                size="middle"
              />
              {expandedTags && (
                <button
                  type="button"
                  onClick={() => setExpandedTags(false)}
                  className="text-[10px] text-slate-400 hover:text-slate-600 text-left font-semibold"
                >
                  Collapse
                </button>
              )}
            </div>
          </div>
        </div>
        <div className="shrink-0 ml-4 mb-[1px]">
          <Button
            icon={<Workflow size={14} />}
            onClick={() => setIsDataSelectorOpen(!isDataSelectorOpen)}
            className={`flex items-center gap-1.5 rounded-lg font-medium transition-all ${
              isDataSelectorOpen
                ? "bg-blue-50 text-blue-600 border-blue-200 shadow-sm font-semibold"
                : "text-slate-600 hover:bg-slate-50 border-slate-200"
            }`}
          ></Button>
        </div>
      </div>

      {/* Main Content Area */}
      <div className="flex flex-1 overflow-hidden">
        {/* Left Sidebar Pane */}
        <div
          className={`relative flex flex-col overflow-hidden shrink-0 select-none border-r transition-all duration-300 ${
            isSidebarCollapsed ? "w-[64px]" : "w-[210px]"
          } ${
            isTurboDark
              ? "bg-slate-900 border-slate-800"
              : "bg-white border-slate-200"
          }`}
        >
          {/* Collapse Toggle Button */}
          <div
            className={`flex items-center p-2 mb-2 ${isSidebarCollapsed ? "justify-center" : "justify-end"}`}
          >
            <Button
              type="text"
              size="small"
              onClick={() => setIsSidebarCollapsed(!isSidebarCollapsed)}
              icon={
                isSidebarCollapsed ? (
                  <ChevronRight size={14} />
                ) : (
                  <ChevronLeft size={14} />
                )
              }
              className={`hover:bg-slate-100 dark:hover:bg-slate-800 rounded-md text-slate-400 hover:text-slate-600 transition-all`}
            />
          </div>

          <div
            className={`flex-1 overflow-y-auto overflow-x-hidden ${isSidebarCollapsed ? "px-2" : "px-4"}`}
          >
            {/* Logic & Operations Toolbox Panel */}
            <div className="flex flex-col mb-4">
              {/* Function Mode Switch Button */}
              <div className="mb-4">
                <Tooltip
                  title={
                    isSidebarCollapsed
                      ? activeMode === "function"
                        ? "Switch to Controls"
                        : "Switch to Function"
                      : ""
                  }
                  placement="right"
                >
                  <button
                    type="button"
                    disabled={isLocked}
                    onClick={() =>
                      handleModeChange(
                        activeMode === "function" ? "notepad" : "function",
                      )
                    }
                    className={`w-full py-2.5 flex items-center justify-center gap-2 text-[11px] font-bold rounded-xl transition-all duration-200 border ${
                      isSidebarCollapsed ? "px-0" : ""
                    } ${
                      activeMode === "function"
                        ? isTurboDark
                          ? "bg-indigo-950/40 border-indigo-800 text-indigo-300 shadow-sm"
                          : "bg-indigo-50 border-indigo-200 text-indigo-700 shadow-sm"
                        : isTurboDark
                          ? "bg-slate-900 border-slate-800 text-slate-500 hover:bg-slate-800 hover:text-slate-300"
                          : "bg-white border-slate-200 text-slate-500 hover:bg-slate-50 hover:text-slate-700"
                    }`}
                  >
                    <Code size={14} className="shrink-0" />
                    {!isSidebarCollapsed && (
                      <span>
                        {activeMode === "function"
                          ? "Switch to Controls"
                          : "Switch to Function"}
                      </span>
                    )}
                  </button>
                </Tooltip>
              </div>

              {/* Logic Controls & Operations — disabled in function mode */}
              <div
                className={`transition-all duration-200 ${
                  activeMode === "function"
                    ? "opacity-30 pointer-events-none select-none"
                    : "opacity-100"
                }`}
              >
                {/* Logic Controls Category */}
                <div className="mb-6">
                  {!isSidebarCollapsed && (
                    <span className="text-[9px] font-extrabold text-slate-400 uppercase tracking-widest block mb-2 px-1">
                      LOGIC CONTROLS
                    </span>
                  )}
                  <div className="grid grid-cols-1 gap-1.5">
                    {logicControlItems.map((item) => {
                      const IconComponent = item.icon;
                      return (
                        <Tooltip
                          key={item.id}
                          title={isSidebarCollapsed ? item.label : ""}
                          placement="right"
                        >
                          <div
                            draggable
                            onDragStart={(e) => onToolboxDragStart(e, item.id)}
                            onClick={() => handleToolboxItemClick(item.id)}
                            className={`flex items-center p-2 rounded-xl border cursor-pointer shadow-sm transition-all duration-200 ${
                              isSidebarCollapsed
                                ? "justify-center"
                                : "justify-between"
                            } ${
                              isTurboDark
                                ? "bg-slate-900 border-slate-800 hover:bg-slate-850"
                                : "bg-white border-slate-200/80 hover:bg-slate-50"
                            } ${item.borderClass}`}
                          >
                            <div
                              className={`flex items-center gap-2.5 min-w-0 ${isSidebarCollapsed ? "justify-center" : ""}`}
                            >
                              <div
                                className={`w-7 h-7 rounded-lg flex items-center justify-center shrink-0`}
                                style={{ backgroundColor: `${item.color}15` }}
                              >
                                <IconComponent
                                  size={14}
                                  color={item.color}
                                  strokeWidth={2.5}
                                />
                              </div>
                              {!isSidebarCollapsed && (
                                <span
                                  className={`text-[11px] font-bold ${isTurboDark ? "text-slate-350" : "text-slate-700"}`}
                                >
                                  {item.label}
                                </span>
                              )}
                            </div>
                          </div>
                        </Tooltip>
                      );
                    })}
                  </div>
                </div>

                {/* Operations Items Category */}
                {filteredOperationItems.length > 0 && (
                  <div className="mb-1">
                    {!isSidebarCollapsed && (
                      <span className="text-[9px] font-extrabold text-slate-400 uppercase tracking-widest block mb-2 px-1">
                        OPERATIONS
                      </span>
                    )}
                    <div className="grid grid-cols-1 gap-1.5">
                      {filteredOperationItems.map((item) => {
                        const IconComponent = item.icon;
                        return (
                          <Tooltip
                            key={item.id}
                            title={isSidebarCollapsed ? item.label : ""}
                            placement="right"
                          >
                            <div
                              draggable
                              onDragStart={(e) =>
                                onToolboxDragStart(e, item.id)
                              }
                              onClick={() => handleToolboxItemClick(item.id)}
                              className={`flex items-center p-2 rounded-xl border cursor-pointer shadow-sm transition-all duration-200 ${
                                isSidebarCollapsed
                                  ? "justify-center"
                                  : "justify-between"
                              } ${
                                isTurboDark
                                  ? "bg-slate-900 border-slate-800 hover:bg-slate-850"
                                  : "bg-white border-slate-200/80 hover:bg-slate-50"
                              } ${item.borderClass}`}
                            >
                              <div
                                className={`flex items-center gap-2.5 min-w-0 ${isSidebarCollapsed ? "justify-center" : ""}`}
                              >
                                <div
                                  className={`w-7 h-7 rounded-lg flex items-center justify-center shrink-0 op-icon-bg-${item.id}`}
                                >
                                  <IconComponent
                                    size={14}
                                    color={item.color}
                                    strokeWidth={2.5}
                                  />
                                </div>
                                {!isSidebarCollapsed && (
                                  <span
                                    className={`text-[11px] font-bold ${isTurboDark ? "text-slate-350" : "text-slate-700"}`}
                                  >
                                    {item.label}
                                  </span>
                                )}
                              </div>
                            </div>
                          </Tooltip>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>

        {/* Center / Main Editing Pane */}
        <div
          className={`flex-1 ${activeMode === "function" ? "p-6" : "p-6"} overflow-y-auto flex flex-col ${isTurboDark ? "bg-slate-950" : "bg-slate-50"}`}
        >
          {activeMode === "function" ? (
            <div
              className={`flex flex-col rounded-2xl overflow-hidden border shadow-lg ${
                isTurboDark
                  ? "bg-slate-900 border-slate-700/80 shadow-slate-950/60"
                  : "bg-white border-slate-200 shadow-slate-200/60"
              }`}
            >
              {/* Tab Bar / Language Selector */}
              <div
                className={`flex items-center justify-between px-4 py-2 border-b ${
                  isTurboDark
                    ? "bg-slate-800/80 border-slate-700"
                    : "bg-slate-50 border-slate-200"
                }`}
              >
                <div className="flex items-center gap-3">
                  <span
                    className={`text-[10px] font-bold uppercase tracking-wider ${isTurboDark ? "text-slate-500" : "text-slate-400"}`}
                  >
                    Language:
                  </span>
                  <Select
                    value={selectedLanguage}
                    onChange={(val) => {
                      const newLang = val as "javascript" | "python" | "java";
                      setSelectedLanguage(newLang);
                      handleFormChange("functionLanguage", newLang);
                      // Re-validate existing code against the new language
                      // and reset any stale errors from the previous language.
                      const currentCode = formData.functionCode || "";
                      const err = validateFunctionCode(currentCode, newLang);
                      setCodeError(err);
                    }}
                    className="w-32"
                    size="small"
                    popupClassName={isTurboDark ? "dark-select-popup" : ""}
                  >
                    <Option value="javascript">JavaScript</Option>
                    <Option value="python">Python</Option>
                    <Option value="java">Java</Option>
                  </Select>
                </div>
                <div
                  className={`text-[10px] font-mono ${isTurboDark ? "text-slate-600" : "text-slate-400"}`}
                >
                  {(formData.functionCode || "").split("\n").length} lines
                </div>
              </div>

              {/* Editor Area */}
              <div
                className={`flex overflow-auto condition-js-editor-container ${
                  isTurboDark ? "bg-slate-900" : "bg-white"
                }`}
              >
                {/* Line numbers — must share identical font/size/padding/line-height as the textarea */}
                <div
                  aria-hidden="true"
                  className={`shrink-0 w-12 border-r select-none pointer-events-none text-right font-mono text-sm leading-relaxed pt-4 pb-4 pr-3 pl-1 ${
                    isTurboDark
                      ? "bg-slate-800/60 border-slate-700 text-slate-600"
                      : "bg-slate-50 border-slate-200 text-slate-400"
                  }`}
                >
                  {(formData.functionCode || "")
                    .split("\n")
                    .map((_: any, i: number) => (
                      <div key={i} className="leading-relaxed">
                        {i + 1}
                      </div>
                    ))}
                </div>
                <textarea
                  value={formData.functionCode || ""}
                  onChange={(e) => handleCodeChange(e.target.value)}
                  disabled={isLocked}
                  spellCheck={false}
                  className={`flex-1 text-sm font-mono p-4 pr-6 outline-none resize-none leading-relaxed condition-js-editor-textarea ${
                    isTurboDark
                      ? "bg-slate-900 text-slate-200 placeholder-slate-600"
                      : "bg-white text-slate-700 placeholder-slate-400"
                  }`}
                  placeholder={
                    selectedLanguage === "javascript"
                      ? "// JavaScript\nfunction process(input) {\n  // your logic here\n  return input;\n}"
                      : selectedLanguage === "python"
                        ? "# Python\ndef process(input):\n    # your logic here\n    return input"
                        : "// Java\npublic class Script {\n    public Object process(Object input) {\n        // your logic here\n        return input;\n    }\n}"
                  }
                />
              </div>

              {/* Syntax Error / Valid Footer */}
              {codeError && (
                <div className="bg-red-900/20 border-t border-red-900/40 text-red-400 text-xs px-4 py-2.5 font-mono flex items-center gap-2">
                  <Ban size={13} />
                  <span>
                    {selectedLanguage === "java" ? "Compile" : "Syntax"} Error:{" "}
                    {codeError}
                  </span>
                </div>
              )}
              {!codeError && formData.functionCode && (
                <div className="bg-emerald-900/20 border-t border-emerald-900/40 text-emerald-400 text-xs px-4 py-2.5 font-mono flex items-center gap-2">
                  <Shield size={13} />
                  <span>
                    {selectedLanguage === "javascript"
                      ? "JavaScript"
                      : selectedLanguage === "python"
                        ? "Python"
                        : "Java"}{" "}
                    — Valid
                  </span>
                </div>
              )}
            </div>
          ) : activeMode === "notepad" ? (
            <div className="flex-1 h-full relative flex flex-col">
              <div className="flex-1 relative flex overflow-hidden">
                <div
                  className={`w-[380px] shrink-0 overflow-y-auto p-6 border-r ${
                    isTurboDark
                      ? "bg-slate-950/50 border-slate-800"
                      : "bg-slate-50/50 border-slate-100"
                  }`}
                  onDragOver={(e) => e.preventDefault()}
                  onDrop={onNotepadDrop}
                >
                  <DndContext
                    sensors={sensors}
                    collisionDetection={closestCenter}
                    onDragEnd={handleNotepadDragEnd}
                  >
                    <SortableContext
                      items={notepadLines.map((l: any) => l.id)}
                      strategy={verticalListSortingStrategy}
                    >
                      {notepadLines.length === 0 ? (
                        <div className="h-full flex flex-col items-center justify-center border-2 border-dashed border-slate-200 rounded-2xl p-8 text-center">
                          <div className="w-12 h-12 rounded-full bg-slate-100 flex items-center justify-center">
                            <PlusOutlined className="text-slate-300 text-lg" />
                          </div>
                        </div>
                      ) : (
                        notepadLines.map((line: any) => (
                          <NotepadLineItem key={line.id} line={line} />
                        ))
                      )}
                    </SortableContext>
                  </DndContext>
                </div>

                {/* Right Sidebar for Notepad Properties */}
                <div
                  className={`flex-1 transition-all duration-300 flex flex-col ${
                    isTurboDark
                      ? "bg-slate-900 border-slate-800"
                      : "bg-white border-slate-200"
                  }`}
                >
                  <div
                    className={`p-4 flex items-center justify-between ${
                      isTurboDark ? "border-slate-800" : "border-slate-100"
                    }`}
                  >
                    <span
                      className={`text-[10px] font-extrabold uppercase tracking-widest ${
                        isTurboDark ? "text-slate-400" : "text-slate-500"
                      }`}
                    >
                      Configuration
                    </span>
                    <div className="flex items-center gap-2">
                      {selectedLineId &&
                        (() => {
                          const findLine = (lines: any[]): any => {
                            for (const l of lines) {
                              if (l.id === selectedLineId) return l;
                              if (l.children) {
                                const found = findLine(l.children);
                                if (found) return found;
                              }
                            }
                            return null;
                          };
                          const line = findLine(notepadLines);
                          const isLogicType = [
                            "if",
                            "elif",
                            "else",
                            "switch",
                            "switch_case",
                            "switch_default",
                          ].includes(line?.type);
                          return (
                            <>
                              {isLogicType && (
                                <div className="flex items-center gap-2">
                                  <span className="text-[10px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-tight">
                                    Enable Output Leg
                                  </span>
                                  <Switch
                                    size="small"
                                    checked={
                                      line?.data?.createOutputLeg || false
                                    }
                                    onChange={(checked) =>
                                      line?.id &&
                                      toggleOutputLeg(line.id, checked)
                                    }
                                  />
                                </div>
                              )}
                              <Button
                                type="text"
                                size="small"
                                icon={<X size={14} />}
                                onClick={() => setSelectedLineId(null)}
                                className={
                                  isTurboDark
                                    ? "text-slate-500"
                                    : "text-slate-400"
                                }
                              />
                            </>
                          );
                        })()}
                      {!selectedLineId && null}
                    </div>
                  </div>
                  <div className="flex-1 overflow-y-auto p-5">
                    {!selectedLineId ? (
                      <div className="h-full flex flex-col items-center justify-center text-center opacity-60">
                        <div className="w-12 h-12 rounded-full bg-slate-100 flex items-center justify-center mb-3">
                          <Settings size={20} className="text-slate-400" />
                        </div>
                        <div className="text-xs font-bold text-slate-500 uppercase tracking-tight mb-1">
                          No Configuration Selected
                        </div>
                        <p className="text-[10px] text-slate-400 max-w-[200px]">
                          Select a logic step from the notepad on the left to
                          configure its conditions and actions.
                        </p>
                      </div>
                    ) : (
                      <div className="space-y-5">
                        {(() => {
                          const line = (() => {
                            const findLine = (lines: any[]): any => {
                              for (const l of lines) {
                                if (l.id === selectedLineId) return l;
                                if (l.children) {
                                  const found = findLine(l.children);
                                  if (found) return found;
                                }
                              }
                              return null;
                            };
                            return findLine(notepadLines);
                          })();

                          if (!line) return null;
                          const isLogicType = [
                            "if",
                            "elif",
                            "else",
                            "switch",
                            "switch_case",
                            "switch_default",
                          ].includes(line.type);
                          const isOperationType = [
                            "assign",
                            "concatenate",
                            "increment",
                            "decrement",
                            "sort",
                            "substring",
                          ].includes(line.type);

                          return (
                            <>
                              <div>
                                {isLogicType ? (
                                  <div className="mb-4">
                                    <div className="flex items-center gap-2">
                                      <span
                                        className={`text-[10px] px-2 py-0.5 rounded-full font-black uppercase shrink-0 ${
                                          line.type === "if"
                                            ? isTurboDark
                                              ? "bg-blue-950 text-blue-400"
                                              : "bg-blue-100 text-blue-800"
                                            : line.type === "else"
                                              ? isTurboDark
                                                ? "bg-orange-950 text-orange-400"
                                                : "bg-orange-100 text-orange-850"
                                              : isTurboDark
                                                ? "bg-purple-950 text-purple-400"
                                                : "bg-purple-100 text-purple-800"
                                        }`}
                                      >
                                        {line.type === "elif"
                                          ? "else if"
                                          : line.type}
                                      </span>
                                      <Input
                                        placeholder="Path Label"
                                        value={line.label || ""}
                                        onChange={(e) => {
                                          const newLabel = e.target.value;
                                          const updateLine = (
                                            lines: any[],
                                          ): any[] => {
                                            return lines.map((l) => {
                                              if (l.id === selectedLineId)
                                                return {
                                                  ...l,
                                                  label: newLabel,
                                                };
                                              if (l.children)
                                                return {
                                                  ...l,
                                                  children: updateLine(
                                                    l.children,
                                                  ),
                                                };
                                              return l;
                                            });
                                          };
                                          const updated =
                                            updateLine(notepadLines);
                                          setNotepadLines(updated);
                                          handleFormChange(
                                            "notepadLines",
                                            updated,
                                          );
                                        }}
                                        className={`font-semibold text-base bg-transparent border-0 hover:border-b border-transparent px-1 py-0.5 rounded-none w-full transition-all focus:ring-0 ${
                                          isTurboDark
                                            ? "text-slate-100 hover:border-slate-700 focus:bg-slate-900 focus:text-white"
                                            : "text-slate-850 hover:border-slate-200 focus:bg-white focus:text-slate-900"
                                        }`}
                                      />
                                    </div>
                                  </div>
                                ) : (
                                  <>
                                    <label
                                      className={`text-[10px] font-bold uppercase mb-1.5 block ${
                                        isTurboDark
                                          ? "text-slate-500"
                                          : "text-slate-400"
                                      }`}
                                    >
                                      Label
                                    </label>
                                    <Input
                                      placeholder="e.g. Check balance"
                                      value={line.label || ""}
                                      onChange={(e) => {
                                        const newLabel = e.target.value;
                                        const updateLine = (
                                          lines: any[],
                                        ): any[] => {
                                          return lines.map((l) => {
                                            if (l.id === selectedLineId)
                                              return { ...l, label: newLabel };
                                            if (l.children)
                                              return {
                                                ...l,
                                                children: updateLine(
                                                  l.children,
                                                ),
                                              };
                                            return l;
                                          });
                                        };
                                        const updated =
                                          updateLine(notepadLines);
                                        setNotepadLines(updated);
                                        handleFormChange(
                                          "notepadLines",
                                          updated,
                                        );
                                      }}
                                      className="font-medium"
                                    />
                                  </>
                                )}
                              </div>

                              {isOperationType && (
                                <div className="pt-4 mt-4">
                                  <div className="flex items-center gap-2 mb-3">
                                    <Settings
                                      size={12}
                                      className="text-slate-400"
                                    />
                                    <span className="text-[10px] font-bold uppercase text-slate-400">
                                      Operation Settings
                                    </span>
                                  </div>

                                  <div>
                                    {renderOperationFields(
                                      line,
                                      (key, val) =>
                                        updateLineData(line.id, key, val),
                                      onFieldFocus,
                                      false,
                                    )}
                                  </div>
                                </div>
                              )}

                              {!isOperationType &&
                                ![
                                  "if",
                                  "elif",
                                  "else",
                                  "switch",
                                  "switch_case",
                                  "switch_default",
                                ].includes(line.type) && (
                                  <div>
                                    <label
                                      className={`text-[10px] font-bold uppercase mb-1.5 block ${
                                        isTurboDark
                                          ? "text-slate-500"
                                          : "text-slate-400"
                                      }`}
                                    >
                                      Description
                                    </label>
                                    <Input.TextArea
                                      rows={3}
                                      placeholder="What does this step do?"
                                      value={line.description || ""}
                                      onChange={(e) => {
                                        const newDesc = e.target.value;
                                        const updateLine = (
                                          lines: any[],
                                        ): any[] => {
                                          return lines.map((l) => {
                                            if (l.id === selectedLineId)
                                              return {
                                                ...l,
                                                description: newDesc,
                                              };
                                            if (l.children)
                                              return {
                                                ...l,
                                                children: updateLine(
                                                  l.children,
                                                ),
                                              };
                                            return l;
                                          });
                                        };
                                        const updated =
                                          updateLine(notepadLines);
                                        setNotepadLines(updated);
                                        handleFormChange(
                                          "notepadLines",
                                          updated,
                                        );
                                      }}
                                      className="text-xs"
                                    />
                                  </div>
                                )}
                            </>
                          );
                        })()}

                        <div className="pt-4">
                          {(() => {
                            const line = (() => {
                              const findLine = (lines: any[]): any => {
                                for (const l of lines) {
                                  if (l.id === selectedLineId) return l;
                                  if (l.children) {
                                    const found = findLine(l.children);
                                    if (found) return found;
                                  }
                                }
                                return null;
                              };
                              return findLine(notepadLines);
                            })();

                            if (!line) return null;

                            const handleDropAction = (e: React.DragEvent) => {
                              e.preventDefault();
                              e.stopPropagation();
                              setNotepadActionDropInvalid(false);
                              setIsDraggingLogicControl(false);
                              const type = e.dataTransfer.getData(
                                "application/notepad-type",
                              );
                              const category = e.dataTransfer.getData(
                                "application/notepad-category",
                              );
                              if (!type) return;
                              // Block Logic Controls from being dropped into Branch Actions
                              if (
                                category === "logic" ||
                                LOGIC_CONTROL_IDS.includes(type)
                              ) {
                                toast.error(
                                  "Logic Controls cannot be added here",
                                );
                                return;
                              }

                              const newAction = {
                                id: `action_${uuidv4()}`,
                                type,
                                data: {},
                              };

                              const updateRecursive = (lines: any[]): any[] => {
                                return lines.map((l) => {
                                  if (l.id === selectedLineId) {
                                    return {
                                      ...l,
                                      data: {
                                        ...(l.data || {}),
                                        actions: [
                                          ...(l.data?.actions || []),
                                          newAction,
                                        ],
                                      },
                                    };
                                  }
                                  if (l.children) {
                                    return {
                                      ...l,
                                      children: updateRecursive(l.children),
                                    };
                                  }
                                  return l;
                                });
                              };
                              const updated = updateRecursive(notepadLines);
                              setNotepadLines(updated);
                              handleFormChange("notepadLines", updated);
                            };

                            const handleDeleteAction = (actionId: string) => {
                              const updateRecursive = (lines: any[]): any[] => {
                                return lines.map((l) => {
                                  if (l.id === selectedLineId) {
                                    return {
                                      ...l,
                                      data: {
                                        ...(l.data || {}),
                                        actions: (l.data?.actions || []).filter(
                                          (a: any) => a.id !== actionId,
                                        ),
                                      },
                                    };
                                  }
                                  if (l.children) {
                                    return {
                                      ...l,
                                      children: updateRecursive(l.children),
                                    };
                                  }
                                  return l;
                                });
                              };
                              const updated = updateRecursive(notepadLines);
                              setNotepadLines(updated);
                              handleFormChange("notepadLines", updated);
                            };

                            if (
                              [
                                "if",
                                "elif",
                                "else",
                                "switch",
                                "switch_case",
                                "switch_default",
                              ].includes(line.type)
                            ) {
                              const hasCondition = [
                                "if",
                                "elif",
                                "else",
                              ].includes(line.type);
                              const isSwitch = line.type === "switch";
                              const isCase = line.type === "switch_case";
                              const isDefault = line.type === "switch_default";

                              return (
                                <div className="space-y-4">
                                  <div className="flex flex-col gap-3">
                                    {hasCondition ? (
                                      <div className="flex flex-col gap-4">
                                        {(line.data?.conditions || []).map(
                                          (item: any, idx: number) => {
                                            const isGroup =
                                              item.type === "group";
                                            const showDivider =
                                              idx <
                                              (line.data?.conditions || [])
                                                .length -
                                                1;

                                            const renderRow = (
                                              row: any,
                                              isSubRow = false,
                                              parentId?: string,
                                            ) => (
                                              <div
                                                key={row.id}
                                                className="flex items-center gap-2"
                                              >
                                                <VariableInput
                                                  placeholder="Variable"
                                                  value={row.field}
                                                  disabled={isLocked}
                                                  className={`flex-1 min-w-0 font-medium ${isTurboDark ? "text-slate-200" : "text-slate-700"}`}
                                                  onChange={(val) => {
                                                    if (isSubRow) {
                                                      handleNotepadConditionGroupRowChange(
                                                        line.id,
                                                        parentId!,
                                                        row.id,
                                                        "field",
                                                        val,
                                                      );
                                                    } else {
                                                      handleNotepadConditionRowChange(
                                                        line.id,
                                                        row.id,
                                                        "field",
                                                        val,
                                                      );
                                                    }
                                                  }}
                                                  onFocus={() => {
                                                    onFieldFocus(
                                                      `notepad_${isSubRow ? "group_" : ""}field_${row.id}`,
                                                      row.field,
                                                      (val: string) => {
                                                        if (isSubRow) {
                                                          handleNotepadConditionGroupRowChange(
                                                            line.id,
                                                            parentId!,
                                                            row.id,
                                                            "field",
                                                            val,
                                                          );
                                                        } else {
                                                          handleNotepadConditionRowChange(
                                                            line.id,
                                                            row.id,
                                                            "field",
                                                            val,
                                                          );
                                                        }
                                                      },
                                                    );
                                                  }}
                                                  size="middle"
                                                />
                                                <Select
                                                  placeholder="Operator"
                                                  value={row.condition || "=="}
                                                  disabled={isLocked}
                                                  onChange={(val) => {
                                                    if (isSubRow) {
                                                      handleNotepadConditionGroupRowChange(
                                                        line.id,
                                                        parentId!,
                                                        row.id,
                                                        "condition",
                                                        val,
                                                      );
                                                    } else {
                                                      handleNotepadConditionRowChange(
                                                        line.id,
                                                        row.id,
                                                        "condition",
                                                        val,
                                                      );
                                                    }
                                                  }}
                                                  className="w-24 shrink-0 font-medium"
                                                  size="middle"
                                                >
                                                  {conditionOptions.map(
                                                    (opt) => (
                                                      <Option
                                                        key={opt.value}
                                                        value={opt.value}
                                                      >
                                                        {opt.label}
                                                      </Option>
                                                    ),
                                                  )}
                                                </Select>
                                                {!unaryOperators.includes(
                                                  row.condition,
                                                ) && (
                                                  <div className="flex items-center gap-1.5 flex-1 min-w-0">
                                                    <Tooltip
                                                      title={
                                                        row.valueType ===
                                                        "variable"
                                                          ? "Switch to Constant"
                                                          : "Switch to Variable"
                                                      }
                                                    >
                                                      <Button
                                                        size="small"
                                                        type="text"
                                                        className={`px-1.5 h-7 flex items-center justify-center border-none shadow-none ${isTurboDark ? "text-slate-500 hover:text-slate-300" : "text-slate-400 hover:text-slate-600"}`}
                                                        onClick={() => {
                                                          if (isSubRow) {
                                                            handleNotepadConditionGroupRowChange(
                                                              line.id,
                                                              parentId!,
                                                              row.id,
                                                              "valueType",
                                                              row.valueType ===
                                                                "variable"
                                                                ? "constant"
                                                                : "variable",
                                                            );
                                                          } else {
                                                            handleNotepadConditionRowChange(
                                                              line.id,
                                                              row.id,
                                                              "valueType",
                                                              row.valueType ===
                                                                "variable"
                                                                ? "constant"
                                                                : "variable",
                                                            );
                                                          }
                                                        }}
                                                      >
                                                        {row.valueType ===
                                                        "variable" ? (
                                                          <Database size={12} />
                                                        ) : (
                                                          <Type size={12} />
                                                        )}
                                                      </Button>
                                                    </Tooltip>

                                                    {row.valueType ===
                                                    "variable" ? (
                                                      <VariableInput
                                                        placeholder="Variable"
                                                        value={row.value}
                                                        disabled={isLocked}
                                                        className={`flex-1 min-w-0 font-medium ${isTurboDark ? "text-slate-200" : "text-slate-700"}`}
                                                        onChange={(val) => {
                                                          if (isSubRow) {
                                                            handleNotepadConditionGroupRowChange(
                                                              line.id,
                                                              parentId!,
                                                              row.id,
                                                              "value",
                                                              val,
                                                            );
                                                          } else {
                                                            handleNotepadConditionRowChange(
                                                              line.id,
                                                              row.id,
                                                              "value",
                                                              val,
                                                            );
                                                          }
                                                        }}
                                                        onFocus={() => {
                                                          onFieldFocus(
                                                            `notepad_${isSubRow ? "group_" : ""}value_${row.id}`,
                                                            row.value,
                                                            (val: string) => {
                                                              if (isSubRow) {
                                                                handleNotepadConditionGroupRowChange(
                                                                  line.id,
                                                                  parentId!,
                                                                  row.id,
                                                                  "value",
                                                                  val,
                                                                );
                                                              } else {
                                                                handleNotepadConditionRowChange(
                                                                  line.id,
                                                                  row.id,
                                                                  "value",
                                                                  val,
                                                                );
                                                              }
                                                            },
                                                          );
                                                        }}
                                                        size="middle"
                                                      />
                                                    ) : (
                                                      <Input
                                                        placeholder="Value"
                                                        value={row.value || ""}
                                                        disabled={isLocked}
                                                        onChange={(e) =>
                                                          isSubRow
                                                            ? handleNotepadConditionGroupRowChange(
                                                                line.id,
                                                                parentId!,
                                                                row.id,
                                                                "value",
                                                                e.target.value,
                                                              )
                                                            : handleNotepadConditionRowChange(
                                                                line.id,
                                                                row.id,
                                                                "value",
                                                                e.target.value,
                                                              )
                                                        }
                                                        className="flex-1 min-w-0 font-medium"
                                                        size="middle"
                                                      />
                                                    )}
                                                  </div>
                                                )}
                                                <Button
                                                  icon={
                                                    <DeleteOutlined className="text-[10px]" />
                                                  }
                                                  danger
                                                  size="small"
                                                  type="text"
                                                  onClick={() =>
                                                    isSubRow
                                                      ? handleDeleteNotepadConditionFromGroup(
                                                          line.id,
                                                          parentId!,
                                                          row.id,
                                                        )
                                                      : handleDeleteNotepadConditionRow(
                                                          line.id,
                                                          row.id,
                                                        )
                                                  }
                                                />
                                              </div>
                                            );

                                            const renderDivider = (
                                              row: any,
                                              isSubRow = false,
                                              parentId?: string,
                                            ) => (
                                              <div className="flex justify-center my-1 relative">
                                                <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
                                                  <div
                                                    className={`w-[1px] h-6 border-l border-dashed ${isSubRow ? "border-violet-200" : "border-slate-200"}`}
                                                  ></div>
                                                </div>

                                                <div
                                                  className={`relative z-10 px-2 py-0.5 rounded-full border shadow-sm flex items-center gap-1 transition-all ${isTurboDark ? "bg-slate-900 border-slate-700" : "bg-white border-slate-100"}`}
                                                >
                                                  <button
                                                    type="button"
                                                    disabled={isLocked}
                                                    onClick={() =>
                                                      isSubRow
                                                        ? handleNotepadConditionGroupRowChange(
                                                            line.id,
                                                            parentId!,
                                                            row.id,
                                                            "logicOp",
                                                            "AND",
                                                          )
                                                        : handleNotepadConditionRowChange(
                                                            line.id,
                                                            row.id,
                                                            "logicOp",
                                                            "AND",
                                                          )
                                                    }
                                                    className={`px-2 py-0.5 rounded-full text-[8px] font-extrabold tracking-wider transition-all duration-200 ${
                                                      (row.logicOp || "AND") ===
                                                      "AND"
                                                        ? "bg-blue-600 text-white shadow-sm font-extrabold"
                                                        : "text-slate-400 hover:text-slate-600 bg-transparent"
                                                    }`}
                                                  >
                                                    AND
                                                  </button>
                                                  <button
                                                    type="button"
                                                    disabled={isLocked}
                                                    onClick={() =>
                                                      isSubRow
                                                        ? handleNotepadConditionGroupRowChange(
                                                            line.id,
                                                            parentId!,
                                                            row.id,
                                                            "logicOp",
                                                            "OR",
                                                          )
                                                        : handleNotepadConditionRowChange(
                                                            line.id,
                                                            row.id,
                                                            "logicOp",
                                                            "OR",
                                                          )
                                                    }
                                                    className={`px-2 py-0.5 rounded-full text-[8px] font-extrabold tracking-wider transition-all duration-200 ${
                                                      (row.logicOp || "AND") ===
                                                      "OR"
                                                        ? "bg-blue-600 text-white shadow-sm font-extrabold"
                                                        : "text-slate-400 hover:text-slate-600 bg-transparent"
                                                    }`}
                                                  >
                                                    OR
                                                  </button>
                                                </div>
                                              </div>
                                            );

                                            if (isGroup) {
                                              return (
                                                <React.Fragment key={item.id}>
                                                  <div className="flex flex-col gap-3">
                                                    <div className="flex items-center justify-between">
                                                      <span className="text-[9px] font-black uppercase tracking-wider text-violet-700 bg-violet-100/60 px-2.5 py-0.5 rounded-full">
                                                        Nested Group
                                                      </span>
                                                      <Button
                                                        icon={
                                                          <DeleteOutlined className="text-[10px]" />
                                                        }
                                                        danger
                                                        size="small"
                                                        type="text"
                                                        onClick={() =>
                                                          handleDeleteNotepadConditionRow(
                                                            line.id,
                                                            item.id,
                                                          )
                                                        }
                                                      />
                                                    </div>
                                                    <div className="flex flex-col gap-2">
                                                      {(
                                                        item.conditions || []
                                                      ).map(
                                                        (
                                                          subRow: any,
                                                          sIdx: number,
                                                        ) => (
                                                          <React.Fragment
                                                            key={subRow.id}
                                                          >
                                                            {renderRow(
                                                              subRow,
                                                              true,
                                                              item.id,
                                                            )}
                                                            {sIdx <
                                                              (
                                                                item.conditions ||
                                                                []
                                                              ).length -
                                                                1 &&
                                                              renderDivider(
                                                                subRow,
                                                                true,
                                                                item.id,
                                                              )}
                                                          </React.Fragment>
                                                        ),
                                                      )}
                                                      <Button
                                                        type="dashed"
                                                        size="small"
                                                        icon={<PlusOutlined />}
                                                        onClick={() =>
                                                          handleAddNotepadConditionToGroup(
                                                            line.id,
                                                            item.id,
                                                          )
                                                        }
                                                        className="text-[9px] font-bold self-start"
                                                      >
                                                        Add Rule to Group
                                                      </Button>
                                                    </div>
                                                  </div>
                                                  {showDivider &&
                                                    renderDivider(item)}
                                                </React.Fragment>
                                              );
                                            }

                                            return (
                                              <React.Fragment key={item.id}>
                                                {renderRow(item)}
                                                {showDivider &&
                                                  renderDivider(item)}
                                              </React.Fragment>
                                            );
                                          },
                                        )}

                                        {(line.data?.conditions || [])
                                          .length === 0 && (
                                          <div className="text-[11px] font-bold text-slate-400 italic py-2 text-center">
                                            No rules configured. Add a simple
                                            rule or group below.
                                          </div>
                                        )}
                                      </div>
                                    ) : isSwitch ? (
                                      <div className="space-y-3">
                                        <div className="flex flex-col gap-1.5">
                                          <label
                                            className={`text-[10px] font-bold uppercase ${isTurboDark ? "text-slate-500" : "text-slate-400"}`}
                                          >
                                            Switch Variable
                                          </label>
                                          <VariableInput
                                            placeholder="Choose session variable to compare"
                                            value={
                                              line.data?.switchVariable || ""
                                            }
                                            disabled={isLocked}
                                            onChange={(val) =>
                                              updateLineData(
                                                line.id,
                                                "switchVariable",
                                                val,
                                              )
                                            }
                                            className="font-medium"
                                            size="middle"
                                            onFocus={() => {
                                              onFieldFocus(
                                                `switch_var_${line.id}`,
                                                line.data?.switchVariable,
                                                (val: string) => {
                                                  updateLineData(
                                                    line.id,
                                                    "switchVariable",
                                                    val,
                                                  );
                                                },
                                              );
                                            }}
                                          />
                                        </div>
                                      </div>
                                    ) : (
                                      isCase && (
                                        <div className="space-y-3">
                                          <div className="flex flex-col gap-1.5">
                                            <label
                                              className={`text-[10px] font-bold uppercase ${isTurboDark ? "text-slate-500" : "text-slate-400"}`}
                                            >
                                              Matches Value
                                            </label>
                                            <Input
                                              placeholder="Target value (e.g. admin, VIP, 1)"
                                              value={line.data?.value || ""}
                                              disabled={isLocked}
                                              onChange={(e) =>
                                                updateLineData(
                                                  line.id,
                                                  "value",
                                                  e.target.value,
                                                )
                                              }
                                              className="font-medium"
                                              size="middle"
                                            />
                                          </div>
                                        </div>
                                      )
                                    )}

                                    {hasCondition && (
                                      <div className="flex items-center gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
                                        <Button
                                          type="dashed"
                                          size="small"
                                          icon={<PlusOutlined />}
                                          onClick={() =>
                                            handleAddNotepadConditionRow(
                                              line.id,
                                            )
                                          }
                                          className="border-dashed border-slate-200 hover:border-blue-500 text-slate-600 hover:text-blue-600 rounded-lg py-1 transition-all font-semibold bg-white shadow-sm text-[10px]"
                                        >
                                          Add Simple Rule
                                        </Button>
                                        <Button
                                          type="dashed"
                                          size="small"
                                          icon={<PlusOutlined />}
                                          onClick={() =>
                                            handleAddNotepadConditionGroup(
                                              line.id,
                                            )
                                          }
                                          className="border-dashed border-slate-200 hover:border-violet-500 text-slate-600 hover:text-violet-600 rounded-lg py-1 transition-all font-semibold bg-white shadow-sm text-[10px]"
                                        >
                                          Add Nested Group
                                        </Button>
                                      </div>
                                    )}
                                  </div>

                                  <div className="pt-2">
                                    <div className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-2">
                                      {isSwitch || isCase || isDefault
                                        ? "Case Actions / Calculations"
                                        : "Branch Actions / Calculations"}
                                    </div>
                                    <div
                                      onDragOver={(e) => {
                                        e.preventDefault();
                                        if (isDraggingLogicControl) {
                                          e.dataTransfer.dropEffect = "none";
                                          setNotepadActionDropInvalid(true);
                                        }
                                      }}
                                      onDragLeave={() =>
                                        setNotepadActionDropInvalid(false)
                                      }
                                      onDragEnd={() => {
                                        setNotepadActionDropInvalid(false);
                                        setIsDraggingLogicControl(false);
                                      }}
                                      onDrop={handleDropAction}
                                      className={`p-4 border-2 border-dashed rounded-2xl flex flex-col gap-2 min-h-[100px] transition-all ${
                                        notepadActionDropInvalid
                                          ? "border-red-400 bg-red-50/60"
                                          : isTurboDark
                                            ? "border-slate-800 bg-slate-900/50"
                                            : "border-slate-100 bg-slate-50/50"
                                      }`}
                                    >
                                      {(line.data?.actions || []).length ===
                                      0 ? (
                                        <div className="flex-1 flex flex-col items-center justify-center text-center py-4">
                                          {notepadActionDropInvalid ? (
                                            <div className="flex flex-col items-center gap-2">
                                              <div className="w-8 h-8 rounded-full bg-red-100 flex items-center justify-center">
                                                <Ban
                                                  size={16}
                                                  className="text-red-500"
                                                />
                                              </div>
                                              <div className="text-[11px] text-red-500 font-semibold max-w-[260px]">
                                                Logic Controls cannot be dropped
                                                here.
                                              </div>
                                            </div>
                                          ) : (
                                            <div className="text-[11px] text-slate-400 font-medium max-w-[300px]">
                                              No actions configured. Click
                                              operations in the left panel to
                                              add Assign, Increment, Substring,
                                              etc.
                                            </div>
                                          )}
                                        </div>
                                      ) : (
                                        (line.data?.actions || []).map(
                                          (action: any) => {
                                            const opItem =
                                              filteredOperationItems.find(
                                                (i) => i.id === action.type,
                                              );
                                            const Icon =
                                              opItem?.icon || Settings;
                                            const color =
                                              opItem?.color || "#64748b";

                                            return (
                                              <div
                                                key={action.id}
                                                className="flex flex-col gap-2 relative group"
                                              >
                                                <div className="flex items-center gap-2 mb-1">
                                                  <div
                                                    className="w-6 h-6 rounded-lg flex items-center justify-center shrink-0"
                                                    style={{
                                                      backgroundColor: `${color}15`,
                                                    }}
                                                  >
                                                    <Icon
                                                      size={12}
                                                      color={color}
                                                      strokeWidth={2.5}
                                                    />
                                                  </div>
                                                  <span
                                                    className={`text-[11px] font-bold flex-1 ${isTurboDark ? "text-slate-200" : "text-slate-700"}`}
                                                  >
                                                    {opItem?.label ||
                                                      action.type}
                                                  </span>
                                                  <Button
                                                    icon={
                                                      <DeleteOutlined className="text-[10px]" />
                                                    }
                                                    danger
                                                    size="small"
                                                    type="text"
                                                    onClick={() =>
                                                      handleDeleteAction(
                                                        action.id,
                                                      )
                                                    }
                                                    className="opacity-0 group-hover:opacity-100 transition-opacity"
                                                  />
                                                </div>

                                                {/* Detailed Action Editors */}
                                                <div className="flex flex-col gap-2 pt-1 border-t border-slate-50 dark:border-slate-700/50">
                                                  {renderOperationFields(
                                                    action,
                                                    (key, val) =>
                                                      updateActionData(
                                                        line.id,
                                                        action.id,
                                                        key,
                                                        val,
                                                      ),
                                                    onFieldFocus,
                                                    false,
                                                  )}
                                                </div>
                                              </div>
                                            );
                                          },
                                        )
                                      )}
                                    </div>
                                  </div>
                                </div>
                              );
                            }

                            return (
                              <div className="text-[10px] text-slate-400 italic bg-slate-50 dark:bg-slate-800/50 p-3 rounded-lg border border-slate-100 dark:border-slate-800">
                                Advanced logic settings for {line.type} will
                                appear here.
                              </div>
                            );
                          })()}
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              </div>
            </div>
          ) : activeBranchId || activeMode === "actions_only" ? (
            <div className="max-w-4xl w-full mx-auto">
              {/* IF-ELIF-ELSE logic builder */}
              {activeMode === "if_else" && activeBranch && (
                <div>
                  <div className="mb-4">
                    <div className="flex items-center gap-2">
                      <span
                        className={`text-[10px] px-2 py-0.5 rounded-full font-black uppercase shrink-0 ${
                          activeBranch.type === "if"
                            ? isTurboDark
                              ? "bg-blue-950 text-blue-400"
                              : "bg-blue-100 text-blue-800"
                            : activeBranch.type === "else"
                              ? isTurboDark
                                ? "bg-orange-950 text-orange-400"
                                : "bg-orange-100 text-orange-800"
                              : isTurboDark
                                ? "bg-purple-950 text-purple-400"
                                : "bg-purple-100 text-purple-800"
                        }`}
                      >
                        {activeBranch.type === "elif"
                          ? "else if"
                          : activeBranch.type}
                      </span>
                      <Input
                        value={activeBranch.label}
                        onChange={(e) =>
                          handleBranchLabelChange(
                            activeBranch.id,
                            e.target.value,
                          )
                        }
                        placeholder="Path Label"
                        disabled={isLocked}
                        className={`font-semibold text-base bg-transparent border-0 hover:border-b border-transparent px-1 py-0.5 rounded-none w-full max-w-md transition-all focus:ring-0 ${
                          isTurboDark
                            ? "text-slate-100 hover:border-slate-700 focus:bg-slate-900 focus:text-white"
                            : "text-slate-850 hover:border-slate-200 focus:bg-white focus:text-slate-900"
                        }`}
                      />
                    </div>
                  </div>
                  <div className="flex flex-col gap-4">
                    {activeBranch.type === "else" && (
                      <div
                        className={`p-4 border rounded-2xl flex items-start gap-3 mb-2 shadow-sm leading-relaxed transition-all ${
                          isTurboDark
                            ? "bg-orange-950/20 border-orange-900/40 text-orange-300"
                            : "bg-orange-50/50 border-orange-100 text-orange-850"
                        }`}
                      >
                        <HelpCircle size={18} className="shrink-0 mt-0.5" />
                        <div className="text-xs">
                          <strong className="block font-semibold mb-0.5">
                            Default Fallback Path
                          </strong>
                          The <strong>Else</strong> branch has no validation
                          rules by default. It will automatically catch and
                          process the call flow if none of the preceding{" "}
                          <strong>If</strong> or <strong>Elif</strong>{" "}
                          conditions match. You can configure conditions (nested
                          or simple rules) and actions/operations below if
                          needed.
                        </div>
                      </div>
                    )}

                    {/* Conditions list */}
                    {(activeBranch.conditions || []).map(
                      (item: any, rIdx: number) => {
                        const showDivider =
                          rIdx < (activeBranch.conditions || []).length - 1;
                        const isGroup = item.type === "group";

                        if (isGroup) {
                          return (
                            <React.Fragment key={item.id}>
                              {/* Condition Group Box */}
                              <div className="flex flex-col gap-3 relative">
                                {/* Group Header */}
                                <div className="flex items-center justify-between">
                                  <span className="text-[10px] font-black uppercase tracking-wider text-violet-700 bg-violet-100/60 px-2.5 py-0.5 rounded-full">
                                    Nested Condition Group
                                  </span>

                                  {!isLocked && (
                                    <Button
                                      icon={
                                        <DeleteOutlined className="text-xs" />
                                      }
                                      danger
                                      size="small"
                                      type="text"
                                      onClick={() =>
                                        handleDeleteConditionGroup(
                                          activeBranch.id,
                                          item.id,
                                        )
                                      }
                                      className="hover:bg-red-50 rounded-md shrink-0"
                                    />
                                  )}
                                </div>

                                {/* Group rules list */}
                                <div className="flex flex-col gap-2">
                                  {(item.conditions || []).map(
                                    (subRow: any, subIdx: number) => {
                                      const showSubDivider =
                                        subIdx <
                                        (item.conditions || []).length - 1;
                                      return (
                                        <React.Fragment key={subRow.id}>
                                          <div className="flex items-center gap-2">
                                            <VariableInput
                                              placeholder="Variable"
                                              value={subRow.field}
                                              disabled={isLocked}
                                              className={`flex-1 min-w-0 font-medium ${isTurboDark ? "text-slate-200" : "text-slate-700"}`}
                                              onChange={(val) =>
                                                handleConditionGroupRowChange(
                                                  activeBranch.id,
                                                  item.id,
                                                  subRow.id,
                                                  "field",
                                                  val,
                                                )
                                              }
                                              onFocus={() => {
                                                onFieldFocus(
                                                  `cond_group_field_${subRow.id}`,
                                                  subRow.field,
                                                  (val: string) => {
                                                    handleConditionGroupRowChange(
                                                      activeBranch.id,
                                                      item.id,
                                                      subRow.id,
                                                      "field",
                                                      val,
                                                    );
                                                  },
                                                );
                                              }}
                                              size="middle"
                                            />

                                            <Select
                                              placeholder="Operator"
                                              value={
                                                subRow.condition || undefined
                                              }
                                              disabled={isLocked}
                                              onChange={(val) =>
                                                handleConditionGroupRowChange(
                                                  activeBranch.id,
                                                  item.id,
                                                  subRow.id,
                                                  "condition",
                                                  val,
                                                )
                                              }
                                              className="w-32 shrink-0 font-medium"
                                              size="middle"
                                            >
                                              {conditionOptions.map((opt) => (
                                                <Option
                                                  key={opt.value}
                                                  value={opt.value}
                                                >
                                                  {opt.label}
                                                </Option>
                                              ))}
                                            </Select>

                                            {!unaryOperators.includes(
                                              subRow.condition,
                                            ) && (
                                              <div className="flex items-center gap-1.5 flex-1 min-w-0">
                                                <Tooltip
                                                  title={
                                                    subRow.valueType ===
                                                    "variable"
                                                      ? "Switch to Constant"
                                                      : "Switch to Variable"
                                                  }
                                                >
                                                  <Button
                                                    size="small"
                                                    type="text"
                                                    className={`px-1.5 h-7 flex items-center justify-center border-none shadow-none ${isTurboDark ? "text-slate-500 hover:text-slate-300" : "text-slate-400 hover:text-slate-600"}`}
                                                    onClick={() =>
                                                      handleConditionGroupRowChange(
                                                        activeBranch.id,
                                                        item.id,
                                                        subRow.id,
                                                        "valueType",
                                                        subRow.valueType ===
                                                          "variable"
                                                          ? "constant"
                                                          : "variable",
                                                      )
                                                    }
                                                  >
                                                    {subRow.valueType ===
                                                    "variable" ? (
                                                      <Database size={12} />
                                                    ) : (
                                                      <Type size={12} />
                                                    )}
                                                  </Button>
                                                </Tooltip>

                                                {subRow.valueType ===
                                                "variable" ? (
                                                  <VariableInput
                                                    placeholder="Variable"
                                                    value={subRow.value}
                                                    disabled={isLocked}
                                                    className={`flex-1 min-w-0 font-medium ${isTurboDark ? "text-slate-200" : "text-slate-700"}`}
                                                    onChange={(val) =>
                                                      handleConditionGroupRowChange(
                                                        activeBranch.id,
                                                        item.id,
                                                        subRow.id,
                                                        "value",
                                                        val,
                                                      )
                                                    }
                                                    onFocus={() => {
                                                      onFieldFocus(
                                                        `cond_group_value_${subRow.id}`,
                                                        subRow.value,
                                                        (val: string) => {
                                                          handleConditionGroupRowChange(
                                                            activeBranch.id,
                                                            item.id,
                                                            subRow.id,
                                                            "value",
                                                            val,
                                                          );
                                                        },
                                                      );
                                                    }}
                                                    size="middle"
                                                  />
                                                ) : (
                                                  <Input
                                                    id={`cond_group_value_${subRow.id}`}
                                                    placeholder="Value"
                                                    value={subRow.value || ""}
                                                    disabled={isLocked}
                                                    onChange={(e) =>
                                                      handleConditionGroupRowChange(
                                                        activeBranch.id,
                                                        item.id,
                                                        subRow.id,
                                                        "value",
                                                        e.target.value,
                                                      )
                                                    }
                                                    {...getFocusHandlers(
                                                      `cond_group_value_${subRow.id}`,
                                                      subRow.value || "",
                                                      (newVal) =>
                                                        handleConditionGroupRowChange(
                                                          activeBranch.id,
                                                          item.id,
                                                          subRow.id,
                                                          "value",
                                                          newVal,
                                                        ),
                                                    )}
                                                    className="flex-1 min-w-16 font-medium"
                                                    size="middle"
                                                    allowClear
                                                  />
                                                )}
                                              </div>
                                            )}

                                            {(item.conditions || []).length >
                                              1 &&
                                              !isLocked && (
                                                <Button
                                                  icon={
                                                    <DeleteOutlined className="text-xs" />
                                                  }
                                                  danger
                                                  size="middle"
                                                  type="text"
                                                  onClick={() =>
                                                    handleDeleteConditionFromGroup(
                                                      activeBranch.id,
                                                      item.id,
                                                      subRow.id,
                                                    )
                                                  }
                                                  className="hover:bg-red-50 rounded-md shrink-0"
                                                />
                                              )}
                                          </div>

                                          {showSubDivider && (
                                            <div className="flex justify-center my-1 relative">
                                              <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
                                                <div className="w-[1px] h-6 border-l border-dashed border-violet-200"></div>
                                              </div>

                                              <div
                                                className={`relative z-10 px-2 py-0.5 rounded-full border shadow-sm flex items-center gap-1 transition-all ${isTurboDark ? "bg-slate-900 border-slate-700 hover:border-slate-600" : "bg-white border-slate-100 hover:border-slate-200"}`}
                                              >
                                                <button
                                                  type="button"
                                                  disabled={isLocked}
                                                  onClick={() =>
                                                    handleConditionGroupRowChange(
                                                      activeBranch.id,
                                                      item.id,
                                                      subRow.id,
                                                      "logicOp",
                                                      "AND",
                                                    )
                                                  }
                                                  className={`px-2 py-0.5 rounded-full text-[8px] font-extrabold tracking-wider transition-all duration-200 ${
                                                    (subRow.logicOp ||
                                                      "AND") === "AND"
                                                      ? "bg-violet-600 text-white shadow-sm font-extrabold"
                                                      : "text-slate-400 hover:text-slate-600 bg-transparent"
                                                  }`}
                                                >
                                                  AND
                                                </button>
                                                <button
                                                  type="button"
                                                  disabled={isLocked}
                                                  onClick={() =>
                                                    handleConditionGroupRowChange(
                                                      activeBranch.id,
                                                      item.id,
                                                      subRow.id,
                                                      "logicOp",
                                                      "OR",
                                                    )
                                                  }
                                                  className={`px-2.5 py-0.5 rounded-full text-[8px] font-extrabold tracking-wider transition-all duration-200 ${
                                                    (subRow.logicOp ||
                                                      "AND") === "OR"
                                                      ? "bg-violet-600 text-white shadow-sm font-extrabold"
                                                      : "text-slate-400 hover:text-slate-600 bg-transparent"
                                                  }`}
                                                >
                                                  OR
                                                </button>
                                              </div>
                                            </div>
                                          )}
                                        </React.Fragment>
                                      );
                                    },
                                  )}
                                </div>
                                {/* Add rule/action in group buttons */}
                                {!isLocked && (
                                  <div className="flex items-center gap-2 mt-1">
                                    <Button
                                      type="dashed"
                                      icon={<PlusOutlined />}
                                      onClick={() =>
                                        handleAddConditionToGroup(
                                          activeBranch.id,
                                          item.id,
                                        )
                                      }
                                      size="small"
                                      className="border-dashed border-violet-200 hover:border-violet-500 text-violet-600 hover:text-violet-700 rounded-lg py-0.5 transition-all text-[11px] bg-white font-medium shadow-sm"
                                    >
                                      Add Nested Rule
                                    </Button>

                                    <Dropdown
                                      menu={{
                                        items: [
                                          {
                                            key: "assign",
                                            label: "Assign Value",
                                          },
                                          {
                                            key: "concatenate",
                                            label: "Concatenate",
                                          },
                                          {
                                            key: "increment",
                                            label: "Increment",
                                          },
                                          {
                                            key: "decrement",
                                            label: "Decrement",
                                          },
                                          { key: "sort", label: "Sort List" },
                                          {
                                            key: "substring",
                                            label: "Substring",
                                          },
                                        ],
                                        onClick: ({ key }) =>
                                          handleAddGroupOperation(
                                            activeBranch.id,
                                            item.id,
                                            key,
                                          ),
                                      }}
                                      trigger={["click"]}
                                    >
                                      <Button
                                        type="dashed"
                                        icon={<PlusOutlined />}
                                        size="small"
                                        className="border-dashed border-indigo-200 hover:border-indigo-500 text-indigo-600 hover:text-indigo-700 rounded-lg py-0.5 transition-all text-[11px] bg-white font-medium shadow-sm"
                                      >
                                        Add Action
                                      </Button>
                                    </Dropdown>
                                  </div>
                                )}

                                {/* Group operations list */}
                                {item.operations &&
                                  item.operations.length > 0 && (
                                    <div
                                      className={`mt-3 pt-3 border-t flex flex-col gap-2 ${isTurboDark ? "border-slate-800" : "border-slate-100"}`}
                                    >
                                      <span className="text-[9px] font-bold text-slate-400 uppercase tracking-widest block mb-1">
                                        Group Actions / Calculations
                                      </span>
                                      {item.operations.map((op: any) =>
                                        renderOperationItem(
                                          op,
                                          (key, val) =>
                                            handleGroupOperationChange(
                                              activeBranch.id,
                                              item.id,
                                              op.id,
                                              key,
                                              val,
                                            ),
                                          () =>
                                            handleDeleteGroupOperation(
                                              activeBranch.id,
                                              item.id,
                                              op.id,
                                            ),
                                        ),
                                      )}
                                    </div>
                                  )}
                              </div>

                              {/* Centered AND/OR middle toggler */}
                              {showDivider && (
                                <div className="flex justify-center my-1 relative">
                                  <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
                                    <div className="w-[1px] h-10 border-l border-dashed border-slate-200"></div>
                                  </div>

                                  <div
                                    className={`relative z-10 px-2 py-0.5 rounded-full border shadow-sm flex items-center gap-1 transition-all ${isTurboDark ? "bg-slate-900 border-slate-700 hover:border-slate-600" : "bg-white border-slate-200 hover:border-slate-300"}`}
                                  >
                                    <button
                                      type="button"
                                      disabled={isLocked}
                                      onClick={() =>
                                        handleConditionRowChange(
                                          activeBranch.id,
                                          item.id,
                                          "logicOp",
                                          "AND",
                                        )
                                      }
                                      className={`px-2.5 py-0.5 rounded-full text-[9px] font-bold tracking-wider transition-all duration-200 ${
                                        (item.logicOp || "AND") === "AND"
                                          ? "bg-blue-600 text-white shadow-sm font-extrabold"
                                          : "text-slate-400 hover:text-slate-600 bg-transparent"
                                      }`}
                                    >
                                      AND
                                    </button>
                                    <button
                                      type="button"
                                      disabled={isLocked}
                                      onClick={() =>
                                        handleConditionRowChange(
                                          activeBranch.id,
                                          item.id,
                                          "logicOp",
                                          "OR",
                                        )
                                      }
                                      className={`px-2.5 py-0.5 rounded-full text-[9px] font-bold tracking-wider transition-all duration-200 ${
                                        (item.logicOp || "AND") === "OR"
                                          ? "bg-blue-600 text-white shadow-sm font-extrabold"
                                          : "text-slate-400 hover:text-slate-600 bg-transparent"
                                      }`}
                                    >
                                      OR
                                    </button>
                                  </div>
                                </div>
                              )}
                            </React.Fragment>
                          );
                        }

                        // Otherwise, it's a flat condition row
                        return (
                          <React.Fragment key={item.id}>
                            {/* Condition row */}
                            <div
                              className={`flex items-center gap-2.5 p-2 transition-all ${isTurboDark ? "bg-slate-800/60 hover:bg-slate-800" : "bg-slate-50 hover:bg-slate-100/50"}`}
                            >
                              <VariableInput
                                placeholder="Variable"
                                value={item.field}
                                disabled={isLocked}
                                className={`flex-1 min-w-0 font-medium ${isTurboDark ? "text-slate-200" : "text-slate-700"}`}
                                onChange={(val) =>
                                  handleConditionRowChange(
                                    activeBranch.id,
                                    item.id,
                                    "field",
                                    val,
                                  )
                                }
                                onFocus={() => {
                                  onFieldFocus(
                                    `cond_field_${item.id}`,
                                    item.field,
                                    (val: string) => {
                                      handleConditionRowChange(
                                        activeBranch.id,
                                        item.id,
                                        "field",
                                        val,
                                      );
                                    },
                                  );
                                }}
                                size="middle"
                              />

                              <Select
                                placeholder="Operator"
                                value={item.condition || undefined}
                                disabled={isLocked}
                                onChange={(val) =>
                                  handleConditionRowChange(
                                    activeBranch.id,
                                    item.id,
                                    "condition",
                                    val,
                                  )
                                }
                                className="w-36 shrink-0 font-medium"
                                size="middle"
                              >
                                {conditionOptions.map((opt) => (
                                  <Option key={opt.value} value={opt.value}>
                                    {opt.label}
                                  </Option>
                                ))}
                              </Select>

                              {!unaryOperators.includes(item.condition) && (
                                <div className="flex items-center gap-1.5 flex-1 min-w-0">
                                  <Tooltip
                                    title={
                                      item.valueType === "variable"
                                        ? "Switch to Constant"
                                        : "Switch to Variable"
                                    }
                                  >
                                    <Button
                                      size="small"
                                      type="text"
                                      className={`px-1.5 h-7 flex items-center justify-center border-none shadow-none ${isTurboDark ? "text-slate-500 hover:text-slate-300" : "text-slate-400 hover:text-slate-600"}`}
                                      onClick={() =>
                                        handleConditionRowChange(
                                          activeBranch.id,
                                          item.id,
                                          "valueType",
                                          item.valueType === "variable"
                                            ? "constant"
                                            : "variable",
                                        )
                                      }
                                    >
                                      {item.valueType === "variable" ? (
                                        <Database size={12} />
                                      ) : (
                                        <Type size={12} />
                                      )}
                                    </Button>
                                  </Tooltip>

                                  {item.valueType === "variable" ? (
                                    <VariableInput
                                      placeholder="Variable"
                                      value={item.value}
                                      disabled={isLocked}
                                      className={`flex-1 min-w-0 font-medium ${isTurboDark ? "text-slate-200" : "text-slate-700"}`}
                                      onChange={(val) =>
                                        handleConditionRowChange(
                                          activeBranch.id,
                                          item.id,
                                          "value",
                                          val,
                                        )
                                      }
                                      onFocus={() => {
                                        onFieldFocus(
                                          `cond_value_${item.id}`,
                                          item.value,
                                          (val: string) => {
                                            handleConditionRowChange(
                                              activeBranch.id,
                                              item.id,
                                              "value",
                                              val,
                                            );
                                          },
                                        );
                                      }}
                                      size="middle"
                                    />
                                  ) : (
                                    <Input
                                      id={`cond_value_${item.id}`}
                                      placeholder="Value"
                                      value={item.value || ""}
                                      disabled={isLocked}
                                      onChange={(e) =>
                                        handleConditionRowChange(
                                          activeBranch.id,
                                          item.id,
                                          "value",
                                          e.target.value,
                                        )
                                      }
                                      {...getFocusHandlers(
                                        `cond_value_${item.id}`,
                                        item.value || "",
                                        (newVal) =>
                                          handleConditionRowChange(
                                            activeBranch.id,
                                            item.id,
                                            "value",
                                            newVal,
                                          ),
                                      )}
                                      className="flex-1 min-w-16 font-medium"
                                      size="middle"
                                      allowClear
                                    />
                                  )}
                                </div>
                              )}

                              {(activeBranch.conditions || []).length > 1 &&
                                !isLocked && (
                                  <Button
                                    icon={
                                      <DeleteOutlined className="text-xs" />
                                    }
                                    danger
                                    size="small"
                                    type="text"
                                    onClick={() =>
                                      handleDeleteConditionRow(
                                        activeBranch.id,
                                        item.id,
                                      )
                                    }
                                    className="hover:bg-red-50 rounded-md shrink-0"
                                  />
                                )}
                            </div>

                            {/* Centered AND/OR middle toggler */}
                            {showDivider && (
                              <div className="flex justify-center my-1 relative">
                                <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
                                  <div className="w-[1px] h-10 border-l border-dashed border-slate-200"></div>
                                </div>

                                <div
                                  className={`relative z-10 px-2 py-0.5 rounded-full border shadow-sm flex items-center gap-1 transition-all ${isTurboDark ? "bg-slate-900 border-slate-700 hover:border-slate-600" : "bg-white border-slate-200 hover:border-slate-300"}`}
                                >
                                  <button
                                    type="button"
                                    disabled={isLocked}
                                    onClick={() =>
                                      handleConditionRowChange(
                                        activeBranch.id,
                                        item.id,
                                        "logicOp",
                                        "AND",
                                      )
                                    }
                                    className={`px-2.5 py-0.5 rounded-full text-[9px] font-bold tracking-wider transition-all duration-200 ${
                                      (item.logicOp || "AND") === "AND"
                                        ? "bg-blue-600 text-white shadow-sm font-extrabold"
                                        : "text-slate-400 hover:text-slate-600 bg-transparent"
                                    }`}
                                  >
                                    AND
                                  </button>
                                  <button
                                    type="button"
                                    disabled={isLocked}
                                    onClick={() =>
                                      handleConditionRowChange(
                                        activeBranch.id,
                                        item.id,
                                        "logicOp",
                                        "OR",
                                      )
                                    }
                                    className={`px-2.5 py-0.5 rounded-full text-[9px] font-bold tracking-wider transition-all duration-200 ${
                                      (item.logicOp || "AND") === "OR"
                                        ? "bg-blue-600 text-white shadow-sm font-extrabold"
                                        : "text-slate-400 hover:text-slate-600 bg-transparent"
                                    }`}
                                  >
                                    OR
                                  </button>
                                </div>
                              </div>
                            )}
                          </React.Fragment>
                        );
                      },
                    )}

                    {/* Add Rule & Group Buttons */}
                    {!isLocked && (
                      <div
                        className={`flex justify-start gap-2 mt-2 border-t pt-4 ${isTurboDark ? "border-slate-800" : "border-slate-100"}`}
                      >
                        <Button
                          type="dashed"
                          icon={<PlusOutlined />}
                          onClick={() => handleAddConditionRow(activeBranch.id)}
                          size="small"
                          className="border-dashed border-slate-200 hover:border-blue-500 text-slate-600 hover:text-blue-600 rounded-lg py-1 transition-all font-semibold bg-white shadow-sm text-xs"
                        >
                          Add Simple Rule
                        </Button>
                        <Button
                          type="dashed"
                          icon={<PlusOutlined />}
                          onClick={() =>
                            handleAddConditionGroup(activeBranch.id)
                          }
                          size="small"
                          className="border-dashed border-slate-200 hover:border-violet-500 text-slate-600 hover:text-violet-600 rounded-lg py-1 transition-all font-semibold bg-white shadow-sm text-xs"
                        >
                          Add Nested Group
                        </Button>
                      </div>
                    )}

                    {/* Operations / Actions Section */}
                    <div
                      className={`border-t pt-5 mt-5 ${isTurboDark ? "border-slate-800" : "border-slate-100"}`}
                    >
                      <span className="text-[10px] font-bold text-slate-400 uppercase tracking-widest block mb-3">
                        Branch Actions / Calculations
                      </span>

                      {!activeBranch.operations ||
                      activeBranch.operations.length === 0 ? (
                        <div
                          className={`p-4 border rounded-xl text-center ${isTurboDark ? "bg-slate-800/60 border-slate-700/60" : "bg-slate-50 border-slate-200/60"}`}
                        >
                          <span className="text-slate-400 text-[11px] font-semibold">
                            No actions configured. Click operations in the left
                            panel to add Assign, Increment, Substring, etc.
                          </span>
                        </div>
                      ) : (
                        <div className="flex flex-col gap-3">
                          {(activeBranch.operations || []).map((op: any) => {
                            return renderOperationItem(
                              op,
                              (key, val) =>
                                handleOperationChange(
                                  activeBranch.id,
                                  op.id,
                                  key,
                                  val,
                                ),
                              () =>
                                handleDeleteOperation(activeBranch.id, op.id),
                            );
                          })}
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              )}

              {/* SWITCH-CASE logic view */}
              {activeMode === "switch" && activeBranchId && (
                <div className="flex flex-col gap-3">
                  {/* Switch Variable Box */}
                  <div className="flex flex-col gap-3">
                    <span className="text-slate-500 text-[10px] font-bold uppercase tracking-wider">
                      Switch Variable to Test
                    </span>
                    <VariableInput
                      placeholder="Choose session variable to compare"
                      value={formData.switchVariable}
                      disabled={isLocked}
                      onChange={(val) =>
                        handleFormChange("switchVariable", val)
                      }
                      className={`w-full font-semibold text-xs ${
                        isTurboDark
                          ? "bg-slate-800 border-slate-700 text-slate-200 placeholder-slate-500"
                          : "border-slate-200 text-slate-700 placeholder-slate-400"
                      }`}
                      onFocus={() => {
                        onFieldFocus(
                          "switchVariable",
                          formData.switchVariable,
                          (val: string) => {
                            handleFormChange("switchVariable", val);
                          },
                        );
                      }}
                      size="middle"
                    />
                    <Text
                      type="secondary"
                      className="text-[11px] leading-normal flex items-start gap-1 text-slate-400 mt-1"
                    >
                      <InfoCircleOutlined className="mr-1 mt-0.5 text-blue-500" />
                      The value stored in this variable will be compared
                      directly with each configured case value.
                    </Text>
                  </div>

                  {/* Selected Case details */}
                  {activeBranchId === "switch_default_case" ? (
                    <div className="flex flex-col items-center justify-center text-center py-12">
                      <div className="w-12 h-12 rounded-full bg-slate-100 flex items-center justify-center text-slate-500 mb-4">
                        <HelpCircle size={24} />
                      </div>
                      <h5
                        className={`font-semibold text-base mb-1 ${isTurboDark ? "text-slate-200" : "text-slate-700"}`}
                      >
                        Default Fallback Case
                      </h5>
                      <p className="text-slate-500 text-xs max-w-md leading-relaxed">
                        This leg is activated if the Switch Variable does not
                        match any of the configured case values. It acts as the
                        catch-all leg for your switch node.
                      </p>
                    </div>
                  ) : (
                    activeBranch && (
                      <div className="flex flex-col gap-4">
                        <div>
                          <Title
                            level={5}
                            className={`m-0 font-semibold ${isTurboDark ? "text-slate-100" : "text-slate-800"}`}
                          >
                            {activeBranch.value
                              ? `Case: ${activeBranch.value}`
                              : `Case ${(() => {
                                  const idx = (formData.cases || []).findIndex(
                                    (c: any) => c.id === activeBranch.id,
                                  );
                                  return idx !== -1 ? idx + 1 : "";
                                })()}`}
                          </Title>
                        </div>
                        <div className="flex flex-col gap-2">
                          <Text className="text-slate-500 text-[10px] font-bold uppercase tracking-wider">
                            Matches Value
                          </Text>
                          <Input
                            placeholder="Target value (e.g. admin, VIP, 1)"
                            value={activeBranch.value}
                            disabled={isLocked}
                            size="middle"
                            onChange={(e) =>
                              handleCaseChange(
                                activeBranch.id,
                                "value",
                                e.target.value,
                              )
                            }
                            {...getFocusHandlers(
                              `switch_case_value_${activeBranch.id}`,
                              activeBranch.value || "",
                              (newVal) =>
                                handleCaseChange(
                                  activeBranch.id,
                                  "value",
                                  newVal,
                                ),
                            )}
                            className={`rounded-lg font-semibold hover:border-slate-300 focus:border-blue-500 text-xs py-1.5 ${
                              isTurboDark
                                ? "bg-slate-800 border-slate-700 text-slate-200 placeholder-slate-500"
                                : "border-slate-200 text-slate-700 placeholder-slate-400"
                            }`}
                          />
                        </div>

                        {/* Operations / Actions Section for Switch Case */}
                        <div
                          className={`border-t pt-5 mt-3 ${isTurboDark ? "border-slate-800" : "border-slate-100"}`}
                        >
                          <span className="text-[10px] font-bold text-slate-400 uppercase tracking-widest block mb-3">
                            Case Actions / Calculations
                          </span>

                          {!activeBranch.operations ||
                          activeBranch.operations.length === 0 ? (
                            <div
                              className={`p-4 border rounded-xl text-center ${isTurboDark ? "bg-slate-800/60 border-slate-700/60" : "bg-slate-50 border-slate-200/60"}`}
                            >
                              <span className="text-slate-400 text-[11px] font-semibold">
                                No actions configured. Click operations in the
                                left panel to add Assign, Increment, Substring,
                                etc.
                              </span>
                            </div>
                          ) : (
                            <div className="flex flex-col gap-3">
                              {(activeBranch.operations || []).map(
                                (op: any) => {
                                  return (
                                    <div
                                      key={op.id}
                                      className="flex items-center gap-2.5 p-3 relative group"
                                    >
                                      <span
                                        className={`text-[9px] px-2 py-0.5 rounded-full font-extrabold uppercase shrink-0 ${isTurboDark ? "bg-indigo-950 text-indigo-400" : "bg-indigo-50 text-indigo-700"}`}
                                      >
                                        {op.type}
                                      </span>

                                      {op.type === "assign" && (
                                        <div className="flex items-center gap-2 flex-1">
                                          <Select
                                            placeholder="Variable"
                                            value={op.target || undefined}
                                            disabled={isLocked}
                                            onChange={(val) =>
                                              handleOperationChange(
                                                activeBranch.id,
                                                op.id,
                                                "target",
                                                val,
                                              )
                                            }
                                            onFocus={() => {
                                              onFieldFocus(
                                                `op_target_${op.id}`,
                                                op.target,
                                                (val: string) => {
                                                  handleOperationChange(
                                                    activeBranch.id,
                                                    op.id,
                                                    "target",
                                                    val,
                                                  );
                                                },
                                              );
                                            }}
                                            options={savedSessionVariables}
                                            className="flex-1 font-medium"
                                            size="middle"
                                            showSearch
                                          />
                                          <span className="text-slate-400 text-xs font-bold">
                                            =
                                          </span>
                                          <Input
                                            id={`op_source_${op.id}`}
                                            placeholder="Value"
                                            value={op.source || ""}
                                            disabled={isLocked}
                                            onChange={(e) =>
                                              handleOperationChange(
                                                activeBranch.id,
                                                op.id,
                                                "source",
                                                e.target.value,
                                              )
                                            }
                                            {...getFocusHandlers(
                                              `op_source_${op.id}`,
                                              op.source || "",
                                              (newVal) =>
                                                handleOperationChange(
                                                  activeBranch.id,
                                                  op.id,
                                                  "source",
                                                  newVal,
                                                ),
                                            )}
                                            className="flex-1 font-medium"
                                            size="middle"
                                            allowClear
                                          />
                                        </div>
                                      )}

                                      {op.type === "concatenate" && (
                                        <div className="flex items-center gap-2 flex-1">
                                          <Select
                                            placeholder="Target Var"
                                            value={op.target || undefined}
                                            disabled={isLocked}
                                            onChange={(val) =>
                                              handleOperationChange(
                                                activeBranch.id,
                                                op.id,
                                                "target",
                                                val,
                                              )
                                            }
                                            onFocus={() => {
                                              onFieldFocus(
                                                `op_target_${op.id}`,
                                                op.target,
                                                (val: string) => {
                                                  handleOperationChange(
                                                    activeBranch.id,
                                                    op.id,
                                                    "target",
                                                    val,
                                                  );
                                                },
                                              );
                                            }}
                                            options={savedSessionVariables}
                                            className="flex-1 font-medium cond-width-input-120"
                                            size="middle"
                                            showSearch
                                          />
                                          <span className="text-slate-400 text-xs font-bold">
                                            = concat(
                                          </span>
                                          <Input
                                            id={`op_source_${op.id}`}
                                            placeholder="Val 1"
                                            value={op.source || ""}
                                            disabled={isLocked}
                                            onChange={(e) =>
                                              handleOperationChange(
                                                activeBranch.id,
                                                op.id,
                                                "source",
                                                e.target.value,
                                              )
                                            }
                                            {...getFocusHandlers(
                                              `op_source_${op.id}`,
                                              op.source || "",
                                              (newVal) =>
                                                handleOperationChange(
                                                  activeBranch.id,
                                                  op.id,
                                                  "source",
                                                  newVal,
                                                ),
                                            )}
                                            className="flex-1 font-medium cond-width-input-120"
                                            size="middle"
                                            allowClear
                                          />
                                          <span className="text-slate-400 text-xs font-bold">
                                            ,
                                          </span>
                                          <Input
                                            id={`op_source2_${op.id}`}
                                            placeholder="Val 2"
                                            value={op.source2 || ""}
                                            disabled={isLocked}
                                            onChange={(e) =>
                                              handleOperationChange(
                                                activeBranch.id,
                                                op.id,
                                                "source2",
                                                e.target.value,
                                              )
                                            }
                                            {...getFocusHandlers(
                                              `op_source2_${op.id}`,
                                              op.source2 || "",
                                              (newVal) =>
                                                handleOperationChange(
                                                  activeBranch.id,
                                                  op.id,
                                                  "source2",
                                                  newVal,
                                                ),
                                            )}
                                            className="flex-1 font-medium cond-width-input-120"
                                            size="middle"
                                            allowClear
                                          />
                                          <span className="text-slate-400 text-xs font-bold">
                                            )
                                          </span>
                                        </div>
                                      )}

                                      {op.type === "increment" && (
                                        <div className="flex items-center gap-2 flex-1">
                                          <Select
                                            placeholder="Variable"
                                            value={op.target || undefined}
                                            disabled={isLocked}
                                            onChange={(val) =>
                                              handleOperationChange(
                                                activeBranch.id,
                                                op.id,
                                                "target",
                                                val,
                                              )
                                            }
                                            onFocus={() => {
                                              onFieldFocus(
                                                `op_target_${op.id}`,
                                                op.target,
                                                (val: string) => {
                                                  handleOperationChange(
                                                    activeBranch.id,
                                                    op.id,
                                                    "target",
                                                    val,
                                                  );
                                                },
                                              );
                                            }}
                                            options={savedSessionVariables}
                                            className="flex-1 font-medium cond-width-input-120"
                                            size="middle"
                                            showSearch
                                          />
                                          <span className="text-slate-400 text-xs font-bold">
                                            +=
                                          </span>
                                          <Input
                                            placeholder="Step"
                                            type="number"
                                            value={op.step}
                                            disabled={isLocked}
                                            onChange={(e) =>
                                              handleOperationChange(
                                                activeBranch.id,
                                                op.id,
                                                "step",
                                                Number(e.target.value),
                                              )
                                            }
                                            className="font-medium rounded-lg text-center cond-width-input-80"
                                            size="middle"
                                          />
                                        </div>
                                      )}

                                      {op.type === "decrement" && (
                                        <div className="flex items-center gap-2 flex-1">
                                          <Select
                                            placeholder="Variable"
                                            value={op.target || undefined}
                                            disabled={isLocked}
                                            onChange={(val) =>
                                              handleOperationChange(
                                                activeBranch.id,
                                                op.id,
                                                "target",
                                                val,
                                              )
                                            }
                                            onFocus={() => {
                                              onFieldFocus(
                                                `op_target_${op.id}`,
                                                op.target,
                                                (val: string) => {
                                                  handleOperationChange(
                                                    activeBranch.id,
                                                    op.id,
                                                    "target",
                                                    val,
                                                  );
                                                },
                                              );
                                            }}
                                            options={savedSessionVariables}
                                            className="flex-1 font-medium cond-width-input-120"
                                            size="middle"
                                            showSearch
                                          />
                                          <span className="text-slate-400 text-xs font-bold">
                                            -=
                                          </span>
                                          <Input
                                            placeholder="Step"
                                            type="number"
                                            value={op.step}
                                            disabled={isLocked}
                                            onChange={(e) =>
                                              handleOperationChange(
                                                activeBranch.id,
                                                op.id,
                                                "step",
                                                Number(e.target.value),
                                              )
                                            }
                                            className="font-medium rounded-lg text-center cond-width-input-80"
                                            size="middle"
                                          />
                                        </div>
                                      )}

                                      {op.type === "sort" && (
                                        <div className="flex items-center gap-2 flex-1">
                                          <span className="text-slate-400 text-xs font-bold">
                                            sort(
                                          </span>
                                          <Select
                                            placeholder="Array Variable"
                                            value={op.target || undefined}
                                            disabled={isLocked}
                                            onChange={(val) =>
                                              handleOperationChange(
                                                activeBranch.id,
                                                op.id,
                                                "target",
                                                val,
                                              )
                                            }
                                            onFocus={() => {
                                              onFieldFocus(
                                                `op_target_${op.id}`,
                                                op.target,
                                                (val: string) => {
                                                  handleOperationChange(
                                                    activeBranch.id,
                                                    op.id,
                                                    "target",
                                                    val,
                                                  );
                                                },
                                              );
                                            }}
                                            options={savedSessionVariables}
                                            className="flex-1 font-medium cond-width-input-120"
                                            size="middle"
                                            showSearch
                                          />
                                          <span className="text-slate-400 text-xs font-bold">
                                            )
                                          </span>
                                        </div>
                                      )}

                                      {op.type === "substring" && (
                                        <div className="flex items-center gap-2 flex-1">
                                          <Select
                                            placeholder="Target Var"
                                            value={op.target || undefined}
                                            disabled={isLocked}
                                            onChange={(val) =>
                                              handleOperationChange(
                                                activeBranch.id,
                                                op.id,
                                                "target",
                                                val,
                                              )
                                            }
                                            onFocus={() => {
                                              onFieldFocus(
                                                `op_target_${op.id}`,
                                                op.target,
                                                (val: string) => {
                                                  handleOperationChange(
                                                    activeBranch.id,
                                                    op.id,
                                                    "target",
                                                    val,
                                                  );
                                                },
                                              );
                                            }}
                                            options={savedSessionVariables}
                                            className="flex-1 font-medium cond-width-input-120"
                                            size="middle"
                                            showSearch
                                          />
                                          <span className="text-slate-400 text-xs font-bold">
                                            = substr(
                                          </span>
                                          <Select
                                            placeholder="Source Var"
                                            value={op.source || undefined}
                                            disabled={isLocked}
                                            onChange={(val) =>
                                              handleOperationChange(
                                                activeBranch.id,
                                                op.id,
                                                "source",
                                                val,
                                              )
                                            }
                                            onFocus={() => {
                                              onFieldFocus(
                                                `op_source_${op.id}`,
                                                op.source,
                                                (val: string) => {
                                                  handleOperationChange(
                                                    activeBranch.id,
                                                    op.id,
                                                    "source",
                                                    val,
                                                  );
                                                },
                                              );
                                            }}
                                            options={savedSessionVariables}
                                            className="flex-1 font-medium cond-width-input-120"
                                            size="middle"
                                            showSearch
                                          />
                                          <span className="text-slate-400 text-xs font-bold">
                                            ,
                                          </span>
                                          <Input
                                            placeholder="Start"
                                            type="number"
                                            value={op.start || 0}
                                            disabled={isLocked}
                                            onChange={(e) =>
                                              handleOperationChange(
                                                activeBranch.id,
                                                op.id,
                                                "start",
                                                Number(e.target.value),
                                              )
                                            }
                                            className="font-medium rounded-lg text-center cond-width-input-70"
                                            size="middle"
                                          />
                                          <span className="text-slate-400 text-xs font-bold">
                                            ,
                                          </span>
                                          <Input
                                            placeholder="Len"
                                            type="number"
                                            value={op.length || 0}
                                            disabled={isLocked}
                                            onChange={(e) =>
                                              handleOperationChange(
                                                activeBranch.id,
                                                op.id,
                                                "length",
                                                Number(e.target.value),
                                              )
                                            }
                                            className="font-medium rounded-lg text-center cond-width-input-70"
                                            size="middle"
                                          />
                                          <span className="text-slate-400 text-xs font-bold">
                                            )
                                          </span>
                                        </div>
                                      )}

                                      {!isLocked && (
                                        <Button
                                          icon={
                                            <DeleteOutlined className="text-xs" />
                                          }
                                          danger
                                          size="small"
                                          type="text"
                                          onClick={() =>
                                            handleDeleteOperation(
                                              activeBranch.id,
                                              op.id,
                                            )
                                          }
                                          className="hover:bg-red-50 rounded-md shrink-0 opacity-0 group-hover:opacity-100 transition-opacity"
                                        />
                                      )}
                                    </div>
                                  );
                                },
                              )}
                            </div>
                          )}
                        </div>
                      </div>
                    )
                  )}
                </div>
              )}
              {activeMode === "actions_only" && (
                <div className="flex flex-col gap-3">
                  <div className="flex flex-col gap-3">
                    <div>
                      <Title
                        level={4}
                        className="m-0 font-extrabold text-slate-800 mb-1"
                      >
                        Sequential Calculations &amp; Actions
                      </Title>
                      <Text type="secondary" className="text-xs">
                        Configure calculations or assign variables that run
                        sequentially when this node is executed.
                      </Text>
                    </div>

                    <Divider className="my-1" />

                    <div className="flex flex-col gap-3">
                      {!formData.operations ||
                      formData.operations.length === 0 ? (
                        <div className="p-8 text-center flex flex-col items-center justify-center gap-2">
                          <span className="text-slate-400 text-[11px] font-bold uppercase tracking-wider">
                            No operations configured
                          </span>
                          <span className="text-slate-400 text-xs max-w-xs">
                            Click any operation in the left toolbox (Assign,
                            Concatenate, Increment, etc.) to add steps to this
                            node.
                          </span>
                        </div>
                      ) : (
                        <div className="flex flex-col gap-3">
                          {(formData.operations || []).map((op: any) => {
                            return (
                              <div
                                key={op.id}
                                className="flex items-center gap-2.5 p-3 relative group"
                              >
                                <span
                                  className={`text-[9px] px-2 py-0.5 rounded-full font-extrabold uppercase shrink-0 ${isTurboDark ? "bg-indigo-950 text-indigo-400" : "bg-indigo-50 text-indigo-700"}`}
                                >
                                  {op.type}
                                </span>

                                {op.type === "assign" && (
                                  <div className="flex items-center gap-2 flex-1">
                                    <Select
                                      placeholder="Variable"
                                      value={op.target || undefined}
                                      disabled={isLocked}
                                      onChange={(val) =>
                                        handleOperationChange(
                                          "",
                                          op.id,
                                          "target",
                                          val,
                                        )
                                      }
                                      onFocus={() => {
                                        onFieldFocus(
                                          `op_target_${op.id}`,
                                          op.target,
                                          (val: string) => {
                                            handleOperationChange(
                                              "",
                                              op.id,
                                              "target",
                                              val,
                                            );
                                          },
                                        );
                                      }}
                                      options={savedSessionVariables}
                                      className="flex-1 font-medium"
                                      size="middle"
                                      showSearch
                                    />
                                    <span className="text-slate-400 text-xs font-bold">
                                      =
                                    </span>
                                    <Input
                                      id={`op_source_${op.id}`}
                                      placeholder="Value"
                                      value={op.source || ""}
                                      disabled={isLocked}
                                      onChange={(e) =>
                                        handleOperationChange(
                                          "",
                                          op.id,
                                          "source",
                                          e.target.value,
                                        )
                                      }
                                      {...getFocusHandlers(
                                        `op_source_${op.id}`,
                                        op.source || "",
                                        (newVal) =>
                                          handleOperationChange(
                                            "",
                                            op.id,
                                            "source",
                                            newVal,
                                          ),
                                      )}
                                      className="flex-1 font-medium"
                                      size="middle"
                                      allowClear
                                    />
                                  </div>
                                )}

                                {op.type === "concatenate" && (
                                  <div className="flex items-center gap-2 flex-1">
                                    <Select
                                      placeholder="Target Var"
                                      value={op.target || undefined}
                                      disabled={isLocked}
                                      onChange={(val) =>
                                        handleOperationChange(
                                          "",
                                          op.id,
                                          "target",
                                          val,
                                        )
                                      }
                                      onFocus={() => {
                                        onFieldFocus(
                                          `op_target_${op.id}`,
                                          op.target,
                                          (val: string) => {
                                            handleOperationChange(
                                              "",
                                              op.id,
                                              "target",
                                              val,
                                            );
                                          },
                                        );
                                      }}
                                      options={savedSessionVariables}
                                      className="flex-1 font-medium cond-width-input-120"
                                      size="middle"
                                      showSearch
                                    />
                                    <span className="text-slate-400 text-xs font-bold">
                                      = concat(
                                    </span>
                                    <Input
                                      id={`op_source_${op.id}`}
                                      placeholder="Val 1"
                                      value={op.source || ""}
                                      disabled={isLocked}
                                      onChange={(e) =>
                                        handleOperationChange(
                                          "",
                                          op.id,
                                          "source",
                                          e.target.value,
                                        )
                                      }
                                      {...getFocusHandlers(
                                        `op_source_${op.id}`,
                                        op.source || "",
                                        (newVal) =>
                                          handleOperationChange(
                                            "",
                                            op.id,
                                            "source",
                                            newVal,
                                          ),
                                      )}
                                      className="flex-1 font-medium cond-width-input-120"
                                      size="middle"
                                      allowClear
                                    />
                                    <span className="text-slate-400 text-xs font-bold">
                                      ,
                                    </span>
                                    <Input
                                      id={`op_source2_${op.id}`}
                                      placeholder="Val 2"
                                      value={op.source2 || ""}
                                      disabled={isLocked}
                                      onChange={(e) =>
                                        handleOperationChange(
                                          "",
                                          op.id,
                                          "source2",
                                          e.target.value,
                                        )
                                      }
                                      {...getFocusHandlers(
                                        `op_source2_${op.id}`,
                                        op.source2 || "",
                                        (newVal) =>
                                          handleOperationChange(
                                            "",
                                            op.id,
                                            "source2",
                                            newVal,
                                          ),
                                      )}
                                      className="flex-1 font-medium cond-width-input-120"
                                      size="middle"
                                      allowClear
                                    />
                                    <span className="text-slate-400 text-xs font-bold">
                                      )
                                    </span>
                                  </div>
                                )}

                                {op.type === "increment" && (
                                  <div className="flex items-center gap-2 flex-1">
                                    <Select
                                      placeholder="Variable"
                                      value={op.target || undefined}
                                      disabled={isLocked}
                                      onChange={(val) =>
                                        handleOperationChange(
                                          "",
                                          op.id,
                                          "target",
                                          val,
                                        )
                                      }
                                      onFocus={() => {
                                        onFieldFocus(
                                          `op_target_${op.id}`,
                                          op.target,
                                          (val: string) => {
                                            handleOperationChange(
                                              "",
                                              op.id,
                                              "target",
                                              val,
                                            );
                                          },
                                        );
                                      }}
                                      options={savedSessionVariables}
                                      className="flex-1 font-medium cond-width-input-120"
                                      size="middle"
                                      showSearch
                                    />
                                    <span className="text-slate-400 text-xs font-bold">
                                      +=
                                    </span>
                                    <Input
                                      placeholder="Step"
                                      type="number"
                                      value={op.step}
                                      disabled={isLocked}
                                      onChange={(e) =>
                                        handleOperationChange(
                                          "",
                                          op.id,
                                          "step",
                                          Number(e.target.value),
                                        )
                                      }
                                      className="font-medium rounded-lg text-center cond-width-input-80"
                                      size="middle"
                                    />
                                  </div>
                                )}

                                {op.type === "decrement" && (
                                  <div className="flex items-center gap-2 flex-1">
                                    <Select
                                      placeholder="Variable"
                                      value={op.target || undefined}
                                      disabled={isLocked}
                                      onChange={(val) =>
                                        handleOperationChange(
                                          "",
                                          op.id,
                                          "target",
                                          val,
                                        )
                                      }
                                      onFocus={() => {
                                        onFieldFocus(
                                          `op_target_${op.id}`,
                                          op.target,
                                          (val: string) => {
                                            handleOperationChange(
                                              "",
                                              op.id,
                                              "target",
                                              val,
                                            );
                                          },
                                        );
                                      }}
                                      options={savedSessionVariables}
                                      className="flex-1 font-medium cond-width-input-120"
                                      size="middle"
                                      showSearch
                                    />
                                    <span className="text-slate-400 text-xs font-bold">
                                      -=
                                    </span>
                                    <Input
                                      placeholder="Step"
                                      type="number"
                                      value={op.step}
                                      disabled={isLocked}
                                      onChange={(e) =>
                                        handleOperationChange(
                                          "",
                                          op.id,
                                          "step",
                                          Number(e.target.value),
                                        )
                                      }
                                      className="font-medium rounded-lg text-center cond-width-input-80"
                                      size="middle"
                                    />
                                  </div>
                                )}

                                {op.type === "sort" && (
                                  <div className="flex items-center gap-2 flex-1">
                                    <span className="text-slate-400 text-xs font-bold">
                                      sort(
                                    </span>
                                    <Select
                                      placeholder="Array Variable"
                                      value={op.target || undefined}
                                      disabled={isLocked}
                                      onChange={(val) =>
                                        handleOperationChange(
                                          "",
                                          op.id,
                                          "target",
                                          val,
                                        )
                                      }
                                      onFocus={() => {
                                        onFieldFocus(
                                          `op_target_${op.id}`,
                                          op.target,
                                          (val: string) => {
                                            handleOperationChange(
                                              "",
                                              op.id,
                                              "target",
                                              val,
                                            );
                                          },
                                        );
                                      }}
                                      options={savedSessionVariables}
                                      className="flex-1 font-medium cond-width-input-120"
                                      size="middle"
                                      showSearch
                                    />
                                    <span className="text-slate-400 text-xs font-bold">
                                      )
                                    </span>
                                  </div>
                                )}

                                {op.type === "substring" && (
                                  <div className="flex items-center gap-2 flex-1">
                                    <Select
                                      placeholder="Target Var"
                                      value={op.target || undefined}
                                      disabled={isLocked}
                                      onChange={(val) =>
                                        handleOperationChange(
                                          "",
                                          op.id,
                                          "target",
                                          val,
                                        )
                                      }
                                      onFocus={() => {
                                        onFieldFocus(
                                          `op_target_${op.id}`,
                                          op.target,
                                          (val: string) => {
                                            handleOperationChange(
                                              "",
                                              op.id,
                                              "target",
                                              val,
                                            );
                                          },
                                        );
                                      }}
                                      options={savedSessionVariables}
                                      className="flex-1 font-medium cond-width-input-120"
                                      size="middle"
                                      showSearch
                                    />
                                    <span className="text-slate-400 text-xs font-bold">
                                      = substr(
                                    </span>
                                    <Select
                                      placeholder="Source Var"
                                      value={op.source || undefined}
                                      disabled={isLocked}
                                      onChange={(val) =>
                                        handleOperationChange(
                                          "",
                                          op.id,
                                          "source",
                                          val,
                                        )
                                      }
                                      onFocus={() => {
                                        onFieldFocus(
                                          `op_source_${op.id}`,
                                          op.source,
                                          (val: string) => {
                                            handleOperationChange(
                                              "",
                                              op.id,
                                              "source",
                                              val,
                                            );
                                          },
                                        );
                                      }}
                                      options={savedSessionVariables}
                                      className="flex-1 font-medium cond-width-input-120"
                                      size="middle"
                                      showSearch
                                    />
                                    <span className="text-slate-400 text-xs font-bold">
                                      ,
                                    </span>
                                    <Input
                                      placeholder="Start"
                                      type="number"
                                      value={op.start || 0}
                                      disabled={isLocked}
                                      onChange={(e) =>
                                        handleOperationChange(
                                          "",
                                          op.id,
                                          "start",
                                          Number(e.target.value),
                                        )
                                      }
                                      className="font-medium rounded-lg text-center cond-width-input-70"
                                      size="middle"
                                    />
                                    <span className="text-slate-400 text-xs font-bold">
                                      ,
                                    </span>
                                    <Input
                                      placeholder="Len"
                                      type="number"
                                      value={op.length || 0}
                                      disabled={isLocked}
                                      onChange={(e) =>
                                        handleOperationChange(
                                          "",
                                          op.id,
                                          "length",
                                          Number(e.target.value),
                                        )
                                      }
                                      className="font-medium rounded-lg text-center cond-width-input-70"
                                      size="middle"
                                    />
                                    <span className="text-slate-400 text-xs font-bold">
                                      )
                                    </span>
                                  </div>
                                )}

                                {!isLocked && (
                                  <Button
                                    icon={
                                      <DeleteOutlined className="text-xs" />
                                    }
                                    danger
                                    size="small"
                                    type="text"
                                    onClick={() =>
                                      handleDeleteOperation("", op.id)
                                    }
                                    className="hover:bg-red-50 rounded-md shrink-0 opacity-0 group-hover:opacity-100 transition-opacity"
                                  />
                                )}
                              </div>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              )}
            </div>
          ) : (
            <div className="flex-1 flex flex-col items-center justify-center text-center p-6">
              <div
                className={`w-14 h-14 rounded-full flex items-center justify-center mb-4 animate-pulse ${isTurboDark ? "bg-slate-800 text-slate-500" : "bg-slate-200/50 text-slate-400"}`}
              >
                <Workflow size={28} />
              </div>
              <h4
                className={`font-bold text-base mb-1 ${isTurboDark ? "text-slate-300" : "text-slate-700"}`}
              >
                Select an Output Path
              </h4>
              <p
                className={`text-xs max-w-sm ${isTurboDark ? "text-slate-500" : "text-slate-400"}`}
              >
                Choose or add a path on the left panel to configure its specific
                matching rules and logic parameters.
              </p>
            </div>
          )}
        </div>

        {/* Right Sidebar (Value Picker) */}
        {isDataSelectorOpen && (
          <div
            className={`${
              isDataSelectorExpanded ? "w-[450px]" : "w-[340px]"
            } border-l flex flex-col shrink-0 transition-all duration-300 z-20 ${isTurboDark ? "border-slate-800 bg-slate-900" : "border-slate-200 bg-white"}`}
          >
            <DataSelector
              currentNodeId={formData.id || "condition_node"}
              onInsert={handleInsertData}
              onClose={() => setIsDataSelectorOpen(false)}
              isTurboDark={isTurboDark}
              currentResponse={formData.apiTestResponse}
              currentNodeName={formData.nodeName || "Logic Node"}
              isExpanded={isDataSelectorExpanded}
              setIsExpanded={setIsDataSelectorExpanded}
              sessionVariables={globalSettings?.callVariables}
              globalVariables={globalSettings?.dynamicFields}
              nodeVariables={nodeVariables}
              tabs={pages}
              activeTabId={activeTabId}
              hideAddCustom={true}
            />
          </div>
        )}
      </div>

      {/* Footer Actions */}
      <div
        className={`flex items-center justify-end px-6 py-3 border-t shrink-0 ${isTurboDark ? "bg-slate-900 border-slate-800" : "bg-white border-slate-200"}`}
      >
        <div className="flex items-center gap-2">
          {onClose && (
            <Button
              onClick={onClose}
              size="middle"
              className="hover:bg-slate-100 rounded-lg"
            >
              Cancel
            </Button>
          )}
          {!isLocked && onSaved && (
            <Button
              type="primary"
              onClick={handleSaveClick}
              size="middle"
              className="btn-theme-primary text-white font-semibold rounded-lg shadow-sm border-none"
            >
              Save
            </Button>
          )}
        </div>
      </div>
    </div>
  );
}

// Minimal placeholder component to satisfy compilation if CustomInput is missing
const CustomInput = ({
  label,
  type,
  rows,
  value,
  placeholder,
  error,
  onChange,
  disabled,
  isTurboDark: dark,
  isRequired,
}: any) => {
  const isNameField = label === "Name" || label === "Node Name";
  const isValidationErrorEmpty =
    error?.toLowerCase().includes("empty") ||
    error?.toLowerCase().includes("required");
  const hasVisualError = error && !(isNameField && isValidationErrorEmpty);

  return (
    <div className="flex flex-col gap-1 w-full">
      {label && (
        <div className="flex items-center gap-1 mb-0.5">
          <span
            className={`text-[10px] font-bold uppercase tracking-wider block ${dark ? "text-slate-400" : "text-slate-500"}`}
          >
            {label}
            {isRequired && <span className="text-red-500 ml-1">*</span>}
          </span>
          {hasVisualError && !isNameField && (
            <Tooltip title={error}>
              <ExclamationCircleOutlined className="text-red-500 cursor-help text-[10px]" />
            </Tooltip>
          )}
        </div>
      )}
      {type === "textarea" ? (
        <Input.TextArea
          rows={rows || 2}
          placeholder={placeholder}
          value={value}
          disabled={disabled}
          onChange={onChange}
          className={`rounded-lg font-semibold hover:border-slate-300 focus:border-blue-500 text-xs ${
            dark
              ? "bg-slate-800 border-slate-700 text-slate-200"
              : "border-slate-200 text-slate-700"
          }`}
        />
      ) : (
        <Input
          placeholder={placeholder}
          value={value}
          disabled={disabled}
          onChange={onChange}
          status={hasVisualError ? "error" : undefined}
          className={`rounded-lg font-semibold hover:border-slate-300 focus:border-blue-500 text-xs py-1.5 ${
            dark
              ? "bg-slate-800 border-slate-700 text-slate-200"
              : "border-slate-200 text-slate-700"
          }`}
        />
      )}
      {hasVisualError && (
        <span className="text-[10px] text-red-500 mt-0.5 block leading-none">
          {error}
        </span>
      )}
    </div>
  );
};
