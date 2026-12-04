// /bienvenida no tiene pantalla propia: lleva al panel si hay sesión y al inicio de sesión si no.
import { redirect } from "next/navigation";
import { usuarioActual } from "@/lib/auth/http";
export default async function Bienvenida() {
  redirect(await usuarioActual() ? "/panel" : "/login");
}
