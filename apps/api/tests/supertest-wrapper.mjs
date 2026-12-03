// Wrapper para supertest funcionar com ESM
import supertest from "supertest";

// supertest é uma função que recebe o app e retorna um objeto com métodos .get(), .post(), etc.
// Cada um desses métodos retorna um objeto Test que tem .set(), .expect(), etc.
export default supertest;