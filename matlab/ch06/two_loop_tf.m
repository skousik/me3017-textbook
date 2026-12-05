% Transfer function of the two-loop circuit, solved symbolically, then simulated.
% ME 3017, Unit 6. Uses the Symbolic Math Toolbox and the Control System Toolbox.
addpath(fullfile(fileparts(mfilename("fullpath")), "..", ".."));
c = me3017_style("data");

syms s R C1 C2 L positive
syms Vin Vout Ia Ib Ic
eqs = [Ia == Ib + Ic, ...                          % node a
       Vin - Ib/(C1*s) - Ia*L*s == 0, ...          % left loop
       Ib/(C1*s) - Ic*R - Ic/(C2*s) == 0, ...      % right loop
       Vout == Ic/(C2*s)];                         % output
sol = solve(eqs, [Vout Ia Ib Ic]);
G = simplifyFraction(sol.Vout/Vin);
disp("G(s) ="); disp(G);

% Simulate with R = 10 ohms, C1 = C2 = 0.1 F, L = 1 H, and v_in = sin(t).
[num, den] = numden(subs(G, [R C1 C2 L], [10 0.1 0.1 1]));
sys = tf(sym2poly(num), sym2poly(den))
t = 0:0.01:20;
u = sin(t);
y = lsim(sys, u, t);
figure; hold on;
plot(t, u, "Color", c.gray, "DisplayName", "$v_\mathrm{in}(t)$");
plot(t, y, "DisplayName", "$v_\mathrm{out}(t)$");
xlabel("time $t$ (s)"); ylabel("voltage (V)"); legend("Location", "best");
