import { CustomerEnquiry } from "../../data/store";

export interface EnquiryPipelineSummary {
  totalEnquiries: number;
  totalPipelineValue: number;
  billedCount: number;
  billedValue: number;
  followUpCount: number;
}

export function computeEnquiryPipelineSummary(
  enquiries: CustomerEnquiry[]
): EnquiryPipelineSummary {
  let totalPipelineValue = 0;
  let billedCount = 0;
  let billedValue = 0;
  let followUpCount = 0;

  for (const e of enquiries) {
    const total = Number(e.total) || 0;
    totalPipelineValue += total;
    if (e.status === "billed") {
      billedCount += 1;
      billedValue += total;
    } else if (e.status === "follow_up") {
      followUpCount += 1;
    }
  }

  return {
    totalEnquiries: enquiries.length,
    totalPipelineValue,
    billedCount,
    billedValue,
    followUpCount
  };
}
