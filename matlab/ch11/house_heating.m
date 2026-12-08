% Indoor temperature of a house after its heater turns on, with one thermal
% node (the whole house) and with two (the air and the walls).
% ME 3017, Unit 11.
addpath(fullfile(fileparts(mfilename("fullpath")), "..", ".."));
c = me3017_style("data");

R = 0.005;      % total thermal resistance to the outdoors (K/W)
Cap = 1e7;      % total thermal capacitance (J/K)
qh = 4000;      % heater power (W)
thA = 0;        % outdoor temperature (deg C)

% One node: C dth/dt = q_h - (th - th_a)/R.
t = linspace(0, 48*3600, 1201);
th1 = thA + R*qh*(1 - exp(-t/(R*Cap)));

% Two nodes: the air holds 10% of C and the walls hold 90%,
% with R1 = 0.2 R between the air and the walls and R2 = 0.8 R to the outdoors.
Ca = 0.1*Cap; Cw = 0.9*Cap; R1 = 0.2*R; R2 = 0.8*R;
A = [-1/(R1*Ca), 1/(R1*Ca); 1/(R1*Cw), -1/(R1*Cw) - 1/(R2*Cw)];
B = [1/Ca, 0; 0, 1/(R2*Cw)];          % inputs: q_h and th_a
f = @(t, x) A*x + B*[qh; thA];
[~, X] = ode45(f, t, [thA; thA]);

figure;
plot(t/3600, th1); hold on;
plot(t/3600, X(:, 1), "Color", c.orange);
plot(t/3600, X(:, 2), "--", "Color", c.gray);
xlabel("time $t$ (h)"); ylabel("temperature (deg C)");
legend("one node", "two nodes: air", "two nodes: walls", "Location", "southeast");
fprintf("one node: tau = RC = %.3g h, final %.3g deg C\n", R*Cap/3600, thA + R*qh);
fprintf("two nodes: poles %.3g and %.3g 1/h\n", 3600*eig(A));
