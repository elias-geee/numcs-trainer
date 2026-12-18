#!/usr/bin/env python3
"""Erzeugt die Plots für Zuordnungsfragen (Woche 15, Probeprüfungen 2 und 3).

Aufruf:  ../.venv/bin/python tools/make_exam_plots.py

Die Kurven werden gerechnet, nicht gezeichnet: was im Plot steht, ist das
echte Verhalten der Verfahren. Die Lösungen in den JSON-Dateien beziehen sich
auf die Dateinamen hier.
"""
from pathlib import Path

import matplotlib
matplotlib.use("Agg")
import matplotlib.pyplot as plt
import numpy as np

ROOT = Path(__file__).resolve().parent.parent
plt.rcParams.update({"figure.figsize": (5.6, 3.8), "figure.dpi": 130, "font.size": 10,
                     "axes.grid": True, "grid.alpha": 0.35})


def save(path):
    p = ROOT / path
    p.parent.mkdir(parents=True, exist_ok=True)
    plt.tight_layout(); plt.savefig(p); plt.close()
    print("geschrieben:", path)


# ------------------------------------------------------------------ ODE
def rk(A, b, c):
    A, b, c = np.array(A, float), np.array(b, float), np.array(c, float)

    def step(f, t, y, h):
        k = np.zeros(len(b))
        for i in range(len(b)):
            k[i] = f(t + c[i]*h, y + h*(A[i] @ k))
        return y + h*(b @ k)
    return step


VERF = {
    "eE": rk([[0]], [1], [0]),
    "eMP": rk([[0, 0], [.5, 0]], [0, 1], [0, .5]),
    "RK3": rk([[0, 0, 0], [.5, 0, 0], [-1, 2, 0]], [1/6, 2/3, 1/6], [0, .5, 1]),
    "RK4": rk([[0]*4, [.5, 0, 0, 0], [0, .5, 0, 0], [0, 0, 1, 0]], [1/6, 1/3, 1/3, 1/6], [0, .5, .5, 1]),
}


def ode_fehler(step, f, y0, T, N):
    y, h = y0, T/N
    for i in range(N):
        y = step(f, i*h, y, h)
    return y


def ode_plot(name, path):
    # logistische Gleichung, exakte Lösung bekannt
    f = lambda t, y: y*(5 - 5*y)
    ex = lambda t: 5*.1/(.5 + 4.5*np.exp(-5*t))
    Ns = 2**np.arange(3, 11)
    e = [abs(ode_fehler(VERF[name], f, .1, 1., N) - ex(1.)) for N in Ns]
    plt.figure(); plt.loglog(Ns, e, "o-")
    plt.xlabel("Anzahl Zeitschritte $N$"); plt.ylabel("Fehler bei $T=1$")
    save(path)


# ------------------------------------------------------------------ Quadratur
from scipy.integrate import quad  # noqa: E402


def zus_quad(f, a, b, N, c, w):
    """c, w auf [0,1]"""
    h = (b - a)/N
    x = a + h*(np.arange(N)[:, None] + np.array(c)[None])
    return h*np.sum(f(x) @ np.array(w))


QF = {
    "Mittelpunkt": ([.5], [1]),
    "Trapez": ([0, 1], [.5, .5]),
    "Simpson": ([0, .5, 1], [1/6, 2/3, 1/6]),
    "Gauss3": ((np.polynomial.legendre.leggauss(3)[0] + 1)/2, np.polynomial.legendre.leggauss(3)[1]/2),
}


def quad_plot(f, a, b, name, path, brk=None):
    I = quad(f, a, b, epsabs=1e-15, epsrel=1e-15, limit=200)[0] if brk is None else \
        quad(f, a, brk, epsabs=1e-15, epsrel=1e-15)[0] + quad(f, brk, b, epsabs=1e-15, epsrel=1e-15)[0]
    N = np.unique(np.round(np.logspace(0, 2, 13)).astype(int))
    e = np.array([abs(zus_quad(f, a, b, n, *QF[name]) - I) for n in N])
    plt.figure(); plt.loglog(N, np.maximum(e, 1e-16), "o-")
    plt.xlabel("Anzahl Teilintervalle $N$"); plt.ylabel("Quadraturfehler")
    save(path)
    return np.polyfit(np.log(N[-5:]), np.log(np.maximum(e[-5:], 1e-17)), 1)[0]


# ------------------------------------------------------------------ Chebyshev
def cheb_fehler(f, n):
    k = np.arange(n + 1)
    x = np.cos(np.pi*k/n)
    w = (-1.)**k; w[0] *= .5; w[-1] *= .5
    X = np.linspace(-1, 1, 2001) + 1e-9
    D = X[:, None] - x[None]
    p = (w/D @ f(x)) / np.sum(w/D, axis=1)
    return np.max(np.abs(p - f(X)))


def cheb_plot(f, path):
    n = np.arange(2, 81, 2)
    e = [cheb_fehler(f, m) for m in n]
    plt.figure(); plt.semilogy(n, np.maximum(e, 1e-17), ".-")
    plt.ylim(1e-17, 1e1)
    plt.xlabel("Polynomgrad $n$"); plt.ylabel("max. Fehler")
    save(path)


# ------------------------------------------------------------------ Nullstellen
def iter_plot(path):
    """x e^x = 1: Fehler von Bisektion, Newton und Sekante"""
    from scipy.optimize import brentq
    F, dF = (lambda x: np.exp(x)*x - 1), (lambda x: np.exp(x)*(1 + x))
    xs = brentq(F, 0, 1, xtol=1e-16)
    N = [1.5]
    for _ in range(8):
        N.append(N[-1] - F(N[-1])/dF(N[-1]))
    S = [2.0, 1.5]
    while len(S) < 11 and S[-1] != S[-2] and F(S[-1]) != F(S[-2]):
        S.append(S[-1] - F(S[-1])*(S[-1] - S[-2])/(F(S[-1]) - F(S[-2])))
    a, b, B = 0., 2., []
    for _ in range(18):
        m = (a + b)/2; B.append(m)
        a, b = (m, b) if F(m) < 0 else (a, m)
    plt.figure()
    for X, mk, lab in ((B, "s-", "1"), (N, "o-", "2"), (S[1:], "^-", "3")):
        e = np.abs(np.array(X) - xs); e = e[e > 1e-15]
        plt.semilogy(np.arange(len(e)), e, mk, label="Verfahren " + lab)
    plt.legend(); plt.xlabel("Iteration $k$"); plt.ylabel("$|x^{(k)}-x^*|$")
    save(path)


if __name__ == "__main__":
    for k, n in enumerate(("RK4", "eE", "eMP"), 1):
        ode_plot(n, f"assets/w15/konv-{k}.png")

    # Probeprüfung 2
    glatt = lambda x: 1/(1 + x**2)
    for k, n in enumerate(("Simpson", "Mittelpunkt", "Gauss3"), 1):
        print("  Steigung", n, quad_plot(glatt, 0, 2, n, f"assets/exam/p2-quad-{k}.png"))
    print("  Steigung sqrt/Simpson", quad_plot(np.sqrt, 0, 1, "Simpson", "assets/exam/p2-quad-4.png"))
    iter_plot("assets/exam/p2-iter.png")

    # Probeprüfung 3
    for k, f in enumerate((lambda x: np.abs(x), lambda x: 1/(1 + 25*x**2), lambda x: np.exp(x),
                           lambda x: np.sign(x - .2)), 1):
        cheb_plot(f, f"assets/exam/p3-cheb-{k}.png")
    for k, n in enumerate(("RK3", "eE", "RK4"), 1):
        ode_plot(n, f"assets/exam/p3-ode-{k}.png")
