% Pressure in an air vessel after a small step in the supply pressure.
% ME 3017, Unit 11.
addpath(fullfile(fileparts(mfilename("fullpath")), "..", ".."));
c = me3017_style("data");

V = 0.02;      % vessel volume (m^3)
R = 2e7;       % linearized valve resistance (Pa s/kg)
T = 293;       % air temperature (K)
n = 1;         % 1 for slow (isothermal) filling, 1.4 for fast (adiabatic) filling
dp = 5e4;      % step in the supply pressure (Pa)
Rgas = 287;    % gas constant of air (J/(kg K))

Cg = V/(n*Rgas*T);        % pneumatic capacitance dm/dp (kg/Pa)
tau = R*Cg;               % time constant (s)
t = linspace(0, 20, 801);
p = dp*(1 - exp(-t/tau));     % RC dp_o/dt + p_o = p_i, in deviations
q = (dp - p)/R;               % mass flow through the valve (kg/s)

figure;
subplot(2, 1, 1); plot(t, p/1e5); ylabel("vessel pressure rise (bar)");
subplot(2, 1, 2); plot(t, 1000*q, "Color", c.orange); ylabel("mass flow $q$ (g/s)");
xlabel("time $t$ (s)");
fprintf("C = %.3g kg/Pa, tau = RC = %.3g s\n", Cg, tau);
