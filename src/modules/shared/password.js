// Regras de senha do Cypher e gerador de senha provisória.
const crypto = require("crypto");

const MIN = 8;

// Devolve a mensagem de erro, ou null se a senha é aceitável
function problemaSenha(senha) {
    const s = String(senha || "");
    if (s.length < MIN) return `A senha precisa ter pelo menos ${MIN} caracteres.`;
    if (s.length > 72) return "A senha pode ter no máximo 72 caracteres.";
    if (!/[A-Za-z]/.test(s) || !/[0-9]/.test(s)) return "A senha precisa ter letras e números.";
    return null;
}

// Senha provisória legível (sem 0/O, 1/l/I): ex. "Kp7m-x4Rt-9wQa"
function gerarSenha() {
    const letras = "abcdefghijkmnpqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ";
    const numeros = "23456789";
    const todos = letras + numeros;
    const bloco = () => Array.from({ length: 4 }, () => todos[crypto.randomInt(todos.length)]).join("");
    let senha;
    do { senha = `${bloco()}-${bloco()}-${bloco()}`; } while (problemaSenha(senha));
    return senha;
}

module.exports = { MIN, problemaSenha, gerarSenha };
