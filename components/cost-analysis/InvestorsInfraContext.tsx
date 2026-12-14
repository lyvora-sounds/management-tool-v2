"use client";

import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import type { Mix, R2Delivery } from "@/lib/cost-analysis/model";
import {
  DEFAULT_SHARED_INFRA,
  estimateMonthlyInfraUsd,
  type SharedInfraSettings,
} from "@/lib/cost-analysis/sharedInfra";

type InvestorsInfraContextValue = SharedInfraSettings & {
  setMix: (mix: Mix) => void;
  setCompounding: (value: boolean) => void;
  setR2MbPerUser: (value: number | null) => void;
  setR2Delivery: (value: R2Delivery) => void;
  estimateAtCustomers: (customers: number) => number;
};

const InvestorsInfraContext = createContext<InvestorsInfraContextValue | null>(
  null,
);

export function InvestorsInfraProvider({ children }: { children: ReactNode }) {
  const [mix, setMix] = useState<Mix>(DEFAULT_SHARED_INFRA.mix);
  const [compounding, setCompounding] = useState(DEFAULT_SHARED_INFRA.compounding);
  const [r2MbPerUser, setR2MbPerUser] = useState<number | null>(
    DEFAULT_SHARED_INFRA.r2MbPerUser,
  );
  const [r2Delivery, setR2Delivery] = useState<R2Delivery>(
    DEFAULT_SHARED_INFRA.r2Delivery,
  );

  const settings = useMemo(
    () => ({ mix, compounding, r2MbPerUser, r2Delivery }),
    [mix, compounding, r2MbPerUser, r2Delivery],
  );

  const estimateAtCustomers = useCallback(
    (customers: number) => estimateMonthlyInfraUsd(customers, settings),
    [settings],
  );

  const value = useMemo(
    () => ({
      ...settings,
      setMix,
      setCompounding,
      setR2MbPerUser,
      setR2Delivery,
      estimateAtCustomers,
    }),
    [settings, estimateAtCustomers],
  );

  return (
    <InvestorsInfraContext.Provider value={value}>
      {children}
    </InvestorsInfraContext.Provider>
  );
}

export function useInvestorsInfra(): InvestorsInfraContextValue {
  const ctx = useContext(InvestorsInfraContext);
  if (!ctx) {
    throw new Error("useInvestorsInfra must be used inside InvestorsInfraProvider");
  }
  return ctx;
}
