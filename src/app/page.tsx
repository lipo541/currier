import { LoginForm } from "../components/auth/LoginForm";

export default function Home() {
  return (
    <main>
      <div className="container" style={{display:'flex', justifyContent:'center', alignItems:'center', minHeight:'calc(100vh - 2rem)'}}>
        <LoginForm />
      </div>
    </main>
  );
}
