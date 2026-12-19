import React, { useMemo } from "react";
import {
  Page,
  Text,
  View,
  Document,
  StyleSheet,
  Image,
} from "@react-pdf/renderer";
import Hypher from "hypher";
import english from "hyphenation.en-us";

const hypher = new Hypher(english);

// Define styles
const styles = StyleSheet.create({
  page: {
    padding: 20,
  },
  logoSection: {
    flexDirection: "row",
    justifyContent: "flex-start",
    alignItems: "center",
    width: "33%",
  },
  logo: {
    marginLeft: 10,
    width: 50,
    height: 40,
  },
  logoText: {
    width: 100,
    height: 30,
  },
  titleSection: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-end",
    marginBottom: 15,
    paddingBottom: 5,
    borderBottom: "1px solid black",
  },
  noMargingTitle: {
    marginBottom: 0,
  },
  title: {
    fontWeight: "bold",
    fontSize: 14,
    marginBottom: 5,
    textAlign: "center",
  },
  table: {
    borderBottom: "0px",
    borderRight: "0px",
  },
  tableRow: {
    flexDirection: "row",
    borderBottomWidth: 0.5,
    borderBottomColor: "#000",
    borderBottomStyle: "solid",
    borderLeftWidth: 0.5,
    borderLeftColor: "#000",
    borderLeftStyle: "solid",
  },
  tableCell: {
    flex: 1,
    padding: 5,
    textAlign: "center",
    fontSize: 10,
    borderTopWidth: 0.5,
    borderTopColor: "#000",
    borderTopStyle: "solid",
    borderRightWidth: 0.5,
    borderRightColor: "#000",
    borderRightStyle: "solid",
    flexWrap: "wrap",
    wordBreak: "break-space",
  },
  tableHeader: {
    fontWeight: "bold",
    fontSize: 12,
    borderBottomWidth: 0.5,
    borderBottomColor: "#000",
    borderBottomStyle: "solid",
    borderLeftWidth: 0.5,
    borderLeftColor: "#000",
    borderLeftStyle: "solid",
  },
  tableHeaderCell: {
    flex: 1,
    padding: 5,
    textAlign: "center",
    fontSize: 10,
    fontWeight: "bold",
    borderTopWidth: 0.5,
    borderTopColor: "#000",
    borderTopStyle: "solid",
    borderRightWidth: 0.5,
    borderRightColor: "#000",
    borderRightStyle: "solid",
    backgroundColor: "#eae9e9",
  },
  filterSection: {
    border: "1px solid black",
    padding: "5px",
    marginTop: 5,
    marginBottom: 10,
  },
  filterSectionContent: {
    flexDirection: "row",
    justifyContent: "space-between",
    paddingBottom: 5,
  },
  filterSectionAdditionalContent: {
    paddingTop: 5,
    flexDirection: "row",
    justifyContent: "space-between",
  },
  rangeText: {
    fontSize: 10,
    fontWeight: "bold",
  },
  footer: {
    position: "absolute",
    bottom: 10,
    left: 0,
    right: 0,
    textAlign: "center",
    fontSize: 10,
  },
});

// Types
type columnType = {
  title: string | React.JSX.Element;
  key: string;
  dataIndex: string;
  width?: string | number;
  render?: (value?: any, row?: any, index?: number) => React.JSX.Element | any;
};

interface Section {
  title: string;
  data: any[];
  header?: any;
}

interface PDFTemplateProps {
  sections?: Section[];
  data?: any[] | null;
  range?: string[] | string | undefined;
  fileName: string;
  header?: columnType[];
  primaryFilters?: string[];
  agentName?: string | null;
  employeeType?: string | null;
  department?: string | null;
  filters?: any;
  pageStyle?: { [key: string]: string };
  sectionStyle?: { [key: string]: string };
  orientation?: "portrait" | "landscape";
}

const hyphenationCallback = (word: string): string[] => {
  if (/^\d+$/.test(word)) {
    return word.split("");
  }
  return hypher.hyphenate(word);
};

const PDFTemplate = ({
  sections,
  data,
  fileName,
  header,
  filters,
  primaryFilters = ["Range"],
  orientation = "portrait",
  pageStyle,
  sectionStyle,
}: PDFTemplateProps) => {
  const dateRange = useMemo(() => {
    if (!filters) return undefined;
    let { Range = undefined } = filters as any;
    if (typeof Range === "string") Range = Range.split(",");
    return Range ? { start: Range[0], end: Range[1] } : undefined;
  }, [filters]);

  const filterKeys = filters
    ? Object.keys(filters)?.filter((keys) => !!filters[keys])
    : undefined;

  const chunkArray = (arr: any[] | undefined, chunkSize: number = 3) => {
    return arr?.reduce((result, item, index) => {
      const chunkIndex = Math.floor(index / chunkSize);
      if (!result[chunkIndex]) {
        result[chunkIndex] = [];
      }
      result[chunkIndex].push(item);
      return result;
    }, [] as any[][]);
  };

  const renderFilterChunks = (data: any[] | undefined) => {
    const chunks: any[] = chunkArray(data);
    return (
      chunks?.map((group, groupIndex) => {
        const withDivider = dateRange || groupIndex > 0;
        return (
          <View
            key={`group-${groupIndex}`}
            style={[
              styles.filterSectionAdditionalContent,
              withDivider ? { borderTop: "1px solid black" } : {},
            ]}
          >
            {group.map((item: any) => (
              <Text key={item} style={styles.rangeText}>
                {item} : {filters && filters[item as keyof typeof filters]}
              </Text>
            ))}
          </View>
        );
      }) || null
    );
  };

  const resolvedSections = useMemo(() => {
    if (sections && sections.length > 0) return sections;
    return [
      {
        title: fileName,
        data: data || [],
        filters: filters || {},
      },
    ];
  }, [sections, data, filters, fileName]);

  const isFilterPresent = (filterKeys?.length || 0) > 0;
  return (
    <Document>
      {resolvedSections?.map((section: any, sectionIndex: any) => {
        const sectionFilters = section.filters ?? {};
        const filterKeys = Object.keys(sectionFilters).filter(
          (key) => !!sectionFilters[key],
        );
        const dateRange = sectionFilters?.Range
          ? {
              start: sectionFilters?.Range.split?.(",")[0],
              end: sectionFilters?.Range.split?.(",")[1],
            }
          : undefined;

        const resolvedHeader = section?.header || header || [];
        return (
          <Page
            key={sectionIndex}
            size="A4"
            orientation={orientation}
            style={styles.page}
          >
            <View
              key={sectionIndex}
              fixed
              style={
                isFilterPresent
                  ? [styles.titleSection, styles.noMargingTitle]
                  : [styles.titleSection]
              }
            >
              <View style={styles.logoSection}>
                <Image src={"/assets/img/logo.png"} style={styles.logo} />
              </View>
              <Text style={styles.title}>{section?.title}</Text>
              <View style={styles.logoSection}></View>
            </View>
            {isFilterPresent && (
              <View fixed style={styles.filterSection}>
                {dateRange ? (
                  <>
                    <View style={styles.filterSectionContent}>
                      <Text style={styles.rangeText}>
                        From : {dateRange?.start}
                      </Text>
                      {sectionFilters?.Agent && (
                        <Text style={styles.rangeText}>
                          Agent : {filters?.Agent}
                        </Text>
                      )}
                      <Text style={styles.rangeText}>
                        To : {dateRange?.end}
                      </Text>
                    </View>
                    {renderFilterChunks(
                      filterKeys?.filter(
                        (item) => !primaryFilters?.includes(item),
                      ),
                    )}
                  </>
                ) : (
                  renderFilterChunks(filterKeys)
                )}
              </View>
            )}
            <View style={styles.table}>
              <View style={[styles.tableRow, styles.tableHeader]}>
                {resolvedHeader.map((item: any, index: any) => (
                  <Text style={styles.tableHeaderCell} key={index}>
                    {item?.title}
                  </Text>
                ))}
              </View>
              {section?.data?.map((row: any, index: number) => (
                <View wrap={false} key={index} style={styles.tableRow}>
                  {resolvedHeader.map((item: any, idx: any) => (
                    <Text
                      style={styles.tableCell}
                      key={idx}
                      hyphenationCallback={hyphenationCallback}
                    >
                      {item?.render
                        ? item?.render(
                            item?.dataIndex ? row[item.dataIndex] : row,
                          )
                        : row[item?.dataIndex] || "-"}
                    </Text>
                  ))}
                </View>
              ))}
            </View>
            <Text
              fixed
              style={styles.footer}
              render={({ pageNumber, totalPages }) =>
                `Page ${pageNumber} of ${totalPages}`
              }
            />
          </Page>
        );
      })}
    </Document>
  );
};

export default PDFTemplate;
