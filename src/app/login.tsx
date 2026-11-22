import { useRouter } from "expo-router";
import LoginScreen from "@/screens/LoginScreen";

const Login = () => {
    const router = useRouter();

    const handleLogin = () => {
        router.replace("/");
    };

    return <LoginScreen onLogin={handleLogin} />;
};

export default Login;