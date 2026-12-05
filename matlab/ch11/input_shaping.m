% Input shaping for an overhead crane: a zero-vibration (ZV) shaper.
% ME 3017, Unit 11.
addpath(fullfile(fileparts(mfilename("fullpath")), "..", ".."));
c = me3017_style("data");

g = 9.81;
L = 2;            % true rope length (m)
Ldesign = 2;      % rope length the shaper was designed for (m)
% Operator's command: accelerate 1 s, coast 3 s, decelerate 1 s (moves 4 m).
base = @(t) 1*(t >= 0 & t < 1) - 1*(t >= 4 & t < 5);
half = pi*sqrt(Ldesign/g);                       % half the pendulum period
shaped = @(t) 0.5*base(t) + 0.5*base(t - half);  % two half-size copies

figure; hold on;
cmds = {base, shaped}; names = ["unshaped", "shaped"]; colors = {c.blue, c.orange};
for j = 1:2
    a = cmds{j};
    % State (x, v, phi, phi'); phi is the swing angle.
    f = @(t, z) [z(2); a(t); z(4); -(g/L)*sin(z(3)) - (a(t)/L)*cos(z(3))];
    [t, z] = ode45(f, [0 20], [0; 0; 0; 0], odeset("MaxStep", 0.004));
    plot(t, rad2deg(z(:, 3)), "Color", colors{j}, "DisplayName", names(j));
end
xlabel("time $t$ (s)"); ylabel("swing angle $\varphi$ (deg)"); legend("Location", "best");
