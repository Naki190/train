import { Routes, Route } from "react-router-dom";
import { Card } from "./components/view/card/card";
import Annotation from "./components/view/annotation/annotation";
import LabelAnnotation from "./components/view/label_annotation/label-annotation";
export function ConfigRoutes() {
    return (
        <Routes>
            <Route path="/label_tool" element={<Card />} />
            <Route path="/label_tool/dataset/:datasetId" element={<Annotation />} />
            <Route
                path="/label_tool/dataset/:datasetId/:annotationId"
                element={<LabelAnnotation />}
            />
        </Routes>
    );
}