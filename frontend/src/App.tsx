import { Navigate, Route, Routes } from "react-router-dom";
import { Layout } from "./components/Layout";
import { ClassPage } from "./pages/teacher/ClassPage";
import { NewTextPage } from "./pages/teacher/NewTextPage";
import { ComparePage } from "./pages/teacher/ComparePage";
import { StudentReportPage } from "./pages/teacher/StudentReportPage";
import { StudentSelectPage } from "./pages/student/StudentSelectPage";
import { StudentHomePage } from "./pages/student/StudentHomePage";
import { PlacementPage } from "./pages/student/PlacementPage";
import { ReadPage } from "./pages/student/ReadPage";
import { QuestionsPage } from "./pages/student/QuestionsPage";
import { WordCheckPage } from "./pages/student/WordCheckPage";
import { SignsAdminPage } from "./pages/admin/SignsAdminPage";
import { PrintPage } from "./pages/PrintPage";

export default function App() {
  return (
    <Routes>
      <Route path="/print/:adaptedId" element={<PrintPage />} />
      <Route element={<Layout />}>
        <Route path="/" element={<Navigate to="/teacher" replace />} />
        <Route path="/teacher" element={<ClassPage />} />
        <Route path="/teacher/texts/new" element={<NewTextPage />} />
        <Route path="/teacher/texts/:id/compare" element={<ComparePage />} />
        <Route path="/teacher/students/:id" element={<StudentReportPage />} />
        <Route path="/student" element={<StudentSelectPage />} />
        <Route path="/student/:id" element={<StudentHomePage />} />
        <Route path="/student/:id/placement" element={<PlacementPage />} />
        <Route path="/student/:id/read/:adaptedId" element={<ReadPage />} />
        <Route path="/student/:id/questions/:adaptedId" element={<QuestionsPage />} />
        <Route path="/student/:id/wordcheck/:adaptedId" element={<WordCheckPage />} />
        <Route path="/admin/signs" element={<SignsAdminPage />} />
        <Route path="*" element={<p className="text-xl font-bold">Sayfa bulunamadı.</p>} />
      </Route>
    </Routes>
  );
}
