import React, { useState, useEffect, useRef, useCallback } from "react";
import { DndContext, closestCenter, type DragEndEvent } from "@dnd-kit/core";
import {
  SortableContext,
  horizontalListSortingStrategy,
  useSortable,
} from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { MdDragIndicator } from "react-icons/md";
import { FiChevronLeft, FiChevronRight, FiPlus } from "react-icons/fi";
import { LuChevronsUpDown } from "react-icons/lu";
import { Dropdown, Tooltip } from "antd";
import { Panel } from "reactflow";
import { toast } from "react-toastify";

// --- SortableTab Component ---
const SortableTab = React.memo(
  ({
    page,
    activeTabId,
    handleSwitchPage,
    handleRemovePage,
    pagesLength,
    isFirst,
    handleUpdatePageName,
    allPages,
    deletedPageNames,
    isLocked = false,
    isSidebarActive = false,
  }: {
    page: any;
    activeTabId: string;
    handleSwitchPage: (id: string) => void;
    handleRemovePage: (e: React.MouseEvent, id: string) => void;
    pagesLength: number;
    isFirst: boolean;
    handleUpdatePageName: (id: string, newName: string) => void;
    allPages: any[];
    deletedPageNames: string[];
    isLocked?: boolean;
    isSidebarActive?: boolean;
  }) => {
    const pageId = page.page_uuid || page.id;
    const [isEditing, setIsEditing] = useState(false);
    const [localValue, setLocalValue] = useState(
      page.page_name || page.name || "",
    );

    useEffect(() => {
      setLocalValue(page.page_name || page.name || "");
    }, [page.page_name, page.name]);

    const {
      attributes,
      listeners,
      setNodeRef,
      transform,
      transition,
      isDragging,
    } = useSortable({ id: pageId, disabled: isFirst || isLocked });

    const dndStyle = {
      transform: CSS.Transform.toString(transform),
      transition,
    };

    const inputRef = useRef<HTMLInputElement>(null);

    useEffect(() => {
      if (isEditing && inputRef.current) {
        inputRef.current.focus();
        inputRef.current.select();
      }
    }, [isEditing]);

    const saveRename = () => {
      const trimmed = localValue.trim();
      const oldName = page.page_name || page.name || "";

      if (!trimmed) {
        setIsEditing(false);
        setLocalValue(oldName);
        return;
      }

      if (trimmed === oldName) {
        setIsEditing(false);
        return;
      }

      const lowerNewName = trimmed.toLowerCase();
      const isDuplicate = allPages.some(
        (p) =>
          (p.page_uuid || p.id) !== pageId &&
          (p.page_name || p.name || "").toLowerCase().trim() === lowerNewName,
      );

      if (isDuplicate) {
        toast.error("Page name already exists");
        return;
      }
      const isDeleted = deletedPageNames.some(
        (n) => n.toLowerCase().trim() === lowerNewName,
      );

      if (isDeleted) {
        toast.error(
          "This page name was previously deleted and cannot be reused",
        );
        return;
      }

      setIsEditing(false);
      handleUpdatePageName(pageId, trimmed);
    };

    const handleKeyDown = (e: React.KeyboardEvent) => {
      if (e.key === "Enter") {
        saveRename();
      } else if (e.key === "Escape") {
        setIsEditing(false);
        setLocalValue(page.page_name || page.name || "");
      }
    };

    const fullName = page.page_name || page.name || "";
    const displayName =
      fullName.length > 10 ? fullName.substring(0, 10) + "..." : fullName;

    return (
      <div
        ref={setNodeRef}
        style={dndStyle}
        data-tab-id={pageId}
        className={`footer-nav-tab whitespace-nowrap ${
          activeTabId === pageId ? "active" : ""
        } ${!isFirst ? "is-not-first" : ""} ${isDragging ? "is-dragging" : ""} ${
          isEditing ? "is-editing" : ""
        }`}
        onClick={(e) => {
          if (isEditing) return;
          if (e.detail === 2) {
            if (isFirst || isLocked) return;
            e.stopPropagation();
            setLocalValue(fullName);
            setIsEditing(true);
          } else {
            if (!isSidebarActive) {
              handleSwitchPage(pageId);
            }
          }
        }}
      >
        {isEditing ? (
          <input
            ref={inputRef}
            className="bg-white dark:bg-slate-800 border border-primary shadow-sm outline-none text-gray-900 dark:text-gray-100 w-full px-2 py-0.5 rounded text-sm min-w-20"
            value={localValue}
            onChange={(e) => setLocalValue(e.target.value)}
            onBlur={saveRename}
            onKeyDown={handleKeyDown}
            onClick={(e) => e.stopPropagation()}
            onPointerDown={(e) => e.stopPropagation()}
          />
        ) : (
          <div className="flex items-center gap-1.5 h-full w-full">
            {!isFirst && (
              <div
                {...attributes}
                {...listeners}
                className="footer-drag-handle"
                onDoubleClick={(e) => e.stopPropagation()}
              >
                <MdDragIndicator className="text-gray-400 text-lg shrink-0" />
              </div>
            )}
            <Tooltip title={fullName.length > 10 ? fullName : undefined}>
              <span className="truncate flex-1">{displayName}</span>
            </Tooltip>
          </div>
        )}
        {pagesLength > 1 && !isFirst && !isLocked && (
          <span
            className="footer-nav-tab-close"
            onClick={(e) => handleRemovePage(e, pageId)}
            onPointerDown={(e) => e.stopPropagation()}
          >
            ×
          </span>
        )}
      </div>
    );
  },
);

interface TabSectionProps {
  pages: any[];
  activeTabId: string;
  handleSwitchPage: (id: string) => void;
  handleRemovePage: (e: React.MouseEvent, id: string) => void;
  handleAddPage: () => void;
  handleUpdatePageName: (id: string, newName: string) => void;
  handleDragEnd: (event: DragEndEvent) => void;
  sensors: any;
  deletedPageNames: string[];
  isLocked?: boolean;
  isSidebarActive?: boolean;
}

const TabSection: React.FC<TabSectionProps> = React.memo(
  ({
    pages,
    activeTabId,
    handleSwitchPage,
    handleRemovePage,
    handleAddPage,
    handleUpdatePageName,
    handleDragEnd,
    sensors,
    deletedPageNames,
    isLocked = false,
    isSidebarActive = false,
  }) => {
    const tabsContainerRef = useRef<HTMLDivElement>(null);
    const scrollTabs = (direction: "left" | "right") => {
      if (tabsContainerRef.current) {
        const scrollAmount = 200;
        if (direction === "left") {
          tabsContainerRef.current.scrollBy({
            left: -scrollAmount,
            behavior: "smooth",
          });
        } else {
          tabsContainerRef.current.scrollBy({
            left: scrollAmount,
            behavior: "smooth",
          });
        }
      }
    };
    useEffect(() => {
      if (!tabsContainerRef.current || !activeTabId) return;
      const container = tabsContainerRef.current;
      const activeEl = container.querySelector<HTMLElement>(
        `[data-tab-id="${activeTabId}"]`,
      );
      if (!activeEl) return;

      const containerLeft = container.scrollLeft;
      const containerRight = containerLeft + container.clientWidth;
      const elLeft = activeEl.offsetLeft;
      const elRight = elLeft + activeEl.offsetWidth;

      if (elLeft < containerLeft || elRight > containerRight) {
        activeEl.scrollIntoView({
          behavior: "smooth",
          block: "nearest",
          inline: "nearest",
        });
      }
    }, [activeTabId]);
    const isDraggingTabs = useRef(false);
    const tabsScrollStartX = useRef(0);
    const tabsInitialScrollLeft = useRef(0);
    const dragMovement = useRef(0);

    const handleTabsMouseDown = useCallback((e: React.MouseEvent) => {
      if (!tabsContainerRef.current || e.button !== 0) return;

      if (
        (e.target as HTMLElement).closest(".footer-drag-handle") ||
        (e.target as HTMLElement).closest(".footer-nav-tab")
      )
        return;

      isDraggingTabs.current = true;
      dragMovement.current = 0;
      tabsScrollStartX.current = e.pageX - tabsContainerRef.current.offsetLeft;
      tabsInitialScrollLeft.current = tabsContainerRef.current.scrollLeft;

      tabsContainerRef.current.classList.remove("scroll-smooth");
      tabsContainerRef.current.style.cursor = "grabbing";
      tabsContainerRef.current.style.userSelect = "none";
    }, []);

    const handleTabsMouseMove = useCallback((e: React.MouseEvent) => {
      if (!isDraggingTabs.current || !tabsContainerRef.current) return;

      const x = e.pageX - tabsContainerRef.current.offsetLeft;
      const walk = (x - tabsScrollStartX.current) * 1.5;

      if (Math.abs(walk) > 3) {
        dragMovement.current += Math.abs(
          x -
            (tabsScrollStartX.current +
              (tabsInitialScrollLeft.current -
                tabsContainerRef.current.scrollLeft) /
                1.5),
        );
        tabsContainerRef.current.scrollLeft =
          tabsInitialScrollLeft.current - walk;
      }
    }, []);

    const handleTabsMouseUp = useCallback(() => {
      if (!isDraggingTabs.current) return;

      isDraggingTabs.current = false;
      if (tabsContainerRef.current) {
        tabsContainerRef.current.classList.add("scroll-smooth");
        tabsContainerRef.current.style.cursor = "";
        tabsContainerRef.current.style.userSelect = "";
      }
    }, []);

    const handleTabsClickCapture = useCallback((e: React.MouseEvent) => {
      if (dragMovement.current > 10) {
        e.stopPropagation();
        e.preventDefault();
        dragMovement.current = 0;
      }
    }, []);

    return (
      <Panel position="bottom-center" className="mb-4 designer-footer-panel">
        <div className="designer-footer-bar">
          <button className="footer-nav-btn" onClick={() => scrollTabs("left")}>
            <FiChevronLeft />
          </button>

          <DndContext
            sensors={sensors}
            collisionDetection={closestCenter}
            onDragEnd={handleDragEnd}
          >
            <div
              ref={tabsContainerRef}
              className="flex-1 flex items-center gap-2 overflow-x-auto scroll-smooth mx-2 h-full tabs-scroll-container"
              onMouseDown={handleTabsMouseDown}
              onMouseMove={handleTabsMouseMove}
              onMouseUp={handleTabsMouseUp}
              onMouseLeave={handleTabsMouseUp}
              onClickCapture={handleTabsClickCapture}
            >
              <SortableContext
                items={pages.map((p) => p.page_uuid || p.id)}
                strategy={horizontalListSortingStrategy}
              >
                {pages.map((page, index) => (
                  <SortableTab
                    key={page.page_uuid || page.id}
                    page={page}
                    activeTabId={activeTabId}
                    handleSwitchPage={handleSwitchPage}
                    handleRemovePage={handleRemovePage}
                    pagesLength={pages.length}
                    isFirst={index === 0}
                    handleUpdatePageName={handleUpdatePageName}
                    allPages={pages}
                    deletedPageNames={deletedPageNames}
                    isLocked={isLocked}
                    isSidebarActive={isSidebarActive}
                  />
                ))}
              </SortableContext>
            </div>
          </DndContext>

          <button
            className="footer-nav-btn"
            onClick={() => scrollTabs("right")}
          >
            <FiChevronRight />
          </button>

          <div className="footer-right">
            <Dropdown
              menu={{
                items: pages.map((p) => ({
                  key: p.page_uuid || p.id,
                  label: p.page_name || p.name,
                  onClick: () => {
                    if (!isSidebarActive) {
                      handleSwitchPage(p.page_uuid || p.id);
                    }
                  },
                })),
                className: "designer-pages-dropdown-menu",
              }}
              placement="topRight"
              trigger={["click"]}
              disabled={isSidebarActive}
            >
              <button className="footer-action-btn" disabled={isSidebarActive}>
                <LuChevronsUpDown size={16} />
              </button>
            </Dropdown>

            {isLocked ? (
              <Tooltip title="Read-only — cannot add or delete pages">
                <button
                  className="footer-add-btn ml-1 opacity-40 cursor-not-allowed"
                  disabled
                >
                  <FiPlus size={18} />
                </button>
              </Tooltip>
            ) : (
              <button
                className="footer-add-btn ml-1"
                onClick={handleAddPage}
                title="Add New Page"
              >
                <FiPlus size={18} />
              </button>
            )}
          </div>
        </div>
      </Panel>
    );
  },
);

export default TabSection;
