import { Navigate, createBrowserRouter, type RouteObject } from 'react-router-dom';
import type { ComponentType } from 'react';
import AppShell from './components/AppShell';
import NotFoundPage from './pages/NotFoundPage';
import RulesPage from './pages/dev/RulesPage';
import CalcPage from './pages/dev/CalcPage';
import DataPage from './pages/dev/DataPage';
import ComplexesPage from './pages/dev/ComplexesPage';
import GoldsetPage from './pages/dev/GoldsetPage';
import EstimatesPage from './pages/dev/EstimatesPage';
import GosiPage from './pages/dev/GosiPage';
import * as P from './pages/analyze';
import { SCREENS, type ScreenId } from './screens';

const PAGES: Record<ScreenId, ComponentType> = {
  S01: P.S01ConditionsPage,
  S02: P.S02FundingPage,
  S03: P.S03LoanCommonPage,
  S04: P.S04NoLoanPage,
  S05: P.S05CreditPage,
  S06: P.S06MortgagePage,
  S07: P.S07CreditProductsPage,
  S08: P.S08MortgageProductsPage,
  S09: P.S09FundingResultPage,
  S10: P.S10OpportunityPage,
  S11: P.S11RequiredReturnPage,
  S12: P.S12RegionsPage,
};

export const routes: RouteObject[] = [
  { path: '/', element: <Navigate to="/analyze/conditions" replace /> },
  {
    element: <AppShell />,
    children: SCREENS.map((s) => {
      const Page = PAGES[s.id];
      return { path: s.path, element: <Page /> };
    }),
  },
  { path: '/dev/rules', element: <RulesPage /> },
  { path: '/dev/calc', element: <CalcPage /> },
  { path: '/dev/data', element: <DataPage /> },
  { path: '/dev/complexes', element: <ComplexesPage /> },
  { path: '/dev/goldset', element: <GoldsetPage /> },
  { path: '/dev/estimates', element: <EstimatesPage /> },
  { path: '/dev/gosi', element: <GosiPage /> },
  { path: '*', element: <NotFoundPage /> },
];

export function createAppRouter() {
  return createBrowserRouter(routes);
}
