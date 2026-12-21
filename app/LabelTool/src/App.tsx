import { Layout } from "./app/layout";
import { BrowserRouter } from "react-router-dom";
import { ThemeProvider } from "./components/theme-provider";
import { ConfigRoutes } from "./routes";
import { Toaster } from "./components/ui/toaster";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
const queryClient = new QueryClient();

function App() {
    return (
        <QueryClientProvider client={queryClient}>
            <ThemeProvider defaultTheme="light" storageKey="vite-ui-theme">
                <BrowserRouter>
                    <main className="p-3 scroll-smooth outline-none" tabIndex={0}>
                        <Layout />
                        <ConfigRoutes />
                    </main>
                    <Toaster />

                </BrowserRouter>
            </ThemeProvider>
        </QueryClientProvider>
    );
}
export default App;
