% DC motor speed for a step voltage: full model and the simplified model with La = 0.
% ME 3017, Unit 6. Uses the Control System Toolbox (tf, step).
addpath(fullfile(fileparts(mfilename("fullpath")), "..", ".."));
c = me3017_style("data");

Ra = 1;        % armature resistance (ohm)
La = 5e-3;     % armature inductance (H)
J = 0.02;      % inertia of rotor and load (kg m^2)
b = 0.1;       % bearing friction (N m s/rad)
K = 0.5;       % torque constant = back-EMF constant (N m/A)
E = 6;         % step voltage (V)

s = tf("s");
Gfull = K/((La*s + Ra)*(J*s + b) + K^2);       % Omega(s)/E_a(s)
Km = K/(Ra*b + K^2); Tm = Ra*J/(Ra*b + K^2);
Gsimple = Km/(Tm*s + 1);
fprintf("Km = %.3g rad/(V s), Tm = %.3g ms, La/Ra = %.3g ms\n", Km, 1000*Tm, 1000*La/Ra);

t = linspace(0, min(3, 6*max(Tm, La/Ra) + 0.02), 1500);
figure; hold on;
plot(t, E*step(Gfull, t), "DisplayName", "full model");
plot(t, E*step(Gsimple, t), "--", "DisplayName", "simplified model ($L_a = 0$)");
xlabel("time $t$ (s)"); ylabel("speed $\omega$ (rad/s)"); legend("Location", "best");
