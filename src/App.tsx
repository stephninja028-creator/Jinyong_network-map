/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { lazy, Suspense } from "react";
import { Navigate, Route, Routes } from "react-router-dom";

const Home = lazy(() => import("./pages/Home"));
const ShediaoLanding = lazy(() =>
  import("./pages/ShediaoLanding").then((module) => ({ default: module.ShediaoLanding })),
);
const ShediaoCharacterPage = lazy(() =>
  import("./pages/ShediaoCharacterPage").then((module) => ({ default: module.ShediaoCharacterPage })),
);
const ShediaoTopicPage = lazy(() =>
  import("./pages/ShediaoTopicPage").then((module) => ({ default: module.ShediaoTopicPage })),
);
const GameLobby = lazy(() => import("./pages/GameLobby"));
const BookGamePage = lazy(() => import("./pages/BookGamePage"));
const HuashanGamePage = lazy(() => import("./pages/HuashanGamePage"));

export default function App() {
  return (
    <Suspense fallback={<div className="flex min-h-screen items-center justify-center bg-background font-brush text-3xl text-primary">展开图卷…</div>}>
      <Routes>
        <Route path="/" element={<Home />} />
        <Route path="/shediao" element={<ShediaoLanding />} />
        <Route path="/shediao/map" element={<Home initialBook="shediao" lockBook="shediao" showHero={false} />} />
        <Route path="/shediao/characters/:id" element={<ShediaoCharacterPage />} />
        <Route path="/shediao/topics/:slug" element={<ShediaoTopicPage />} />
        <Route path="/game" element={<GameLobby />} />
        <Route path="/game/huashan" element={<HuashanGamePage />} />
        <Route path="/game/:bookId" element={<BookGamePage />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </Suspense>
  );
}
