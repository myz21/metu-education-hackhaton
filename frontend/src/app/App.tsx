import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Route, Routes } from "react-router-dom";
import AdaptationPreview from "../features/adaptation/AdaptationPreview";
import UploadText from "../features/adaptation/UploadText";
import Login from "../features/auth/Login";
import StudentDetail from "../features/dashboard/StudentDetail";
import TeacherDashboard from "../features/dashboard/TeacherDashboard";
import QuestionScreen from "../features/questions/QuestionScreen";
import Dictionary from "../features/dictionary/Dictionary";
import CatchGame from "../features/game/CatchGame";
import PracticeList from "../features/practice/PracticeList";
import PracticeWord from "../features/practice/PracticeWord";
import Reading from "../features/reading/Reading";
import ResultScreen from "../features/result/ResultScreen";
import StudentHome from "../features/student-home/StudentHome";
import ChoiceExercise from "../features/suffixes/ChoiceExercise";
import MySuffixes from "../features/suffixes/MySuffixes";
import ProductionExercise from "../features/suffixes/ProductionExercise";
import { AuthProvider, RequireStudent, RequireTeacher } from "./AuthProvider";
import StudentLayout from "./StudentLayout";
import TeacherLayout from "./TeacherLayout";

const queryClient = new QueryClient();

export default function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <BrowserRouter basename={import.meta.env.BASE_URL}>
        <AuthProvider>
        <Routes>
          <Route path="/" element={<Login />} />

          <Route path="/teacher" element={<RequireTeacher><TeacherLayout /></RequireTeacher>}>
            <Route index element={<TeacherDashboard />} />
            <Route path="upload" element={<UploadText />} />
            <Route path="preview/:textId" element={<AdaptationPreview />} />
            <Route path="students/:studentId" element={<StudentDetail />} />
          </Route>

          <Route path="/student/:studentId" element={<RequireStudent><StudentLayout /></RequireStudent>}>
            <Route index element={<StudentHome />} />
            <Route path="read/:assignmentId" element={<Reading />} />
            <Route path="questions/:assignmentId" element={<QuestionScreen />} />
            <Route path="result/:assignmentId" element={<ResultScreen />} />
            <Route path="words" element={<Dictionary />} />
            <Route path="practice" element={<PracticeList />} />
            <Route path="practice/:root" element={<PracticeWord />} />
            <Route path="suffixes" element={<MySuffixes />} />
            <Route path="suffixes/production" element={<ProductionExercise />} />
            <Route path="suffixes/:code/:type" element={<ChoiceExercise />} />
            <Route path="game" element={<CatchGame />} />
          </Route>
        </Routes>
        </AuthProvider>
      </BrowserRouter>
    </QueryClientProvider>
  );
}
