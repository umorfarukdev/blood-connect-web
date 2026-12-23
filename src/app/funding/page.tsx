import type { Metadata } from "next";
import FundingPortal from "./funding-portal";

export const metadata: Metadata = {
  title: "Funding | BloodConnect",
  description: "Support BloodConnect and help keep lifesaving blood connections available.",
};

export default function FundingPage() {
  return <FundingPortal />;
}
