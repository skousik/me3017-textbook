% Voltage across a resistor, capacitor, or inductor driven by i(t) = sin(w t).
% ME 3017, Unit 6.
addpath(fullfile(fileparts(mfilename("fullpath")), "..", ".."));
c = me3017_style("data");

element = "capacitor";   % "resistor", "capacitor", or "inductor"
value = 1;               % R (ohm), C (F), or L (H)
w = 1;                   % frequency (rad/s)

t = linspace(0, 15, 800);
i = sin(w*t);                                  % current (A)
switch element
    case "resistor",  v = value*i;             % v = R i
    case "capacitor", v = -cos(w*t)/(value*w); % v = (1/C) * integral of i, without the transient
    case "inductor",  v = value*w*cos(w*t);    % v = L di/dt
end

figure;
subplot(2, 1, 1); plot(t, i); ylabel("current $i$ (A)");
subplot(2, 1, 2); plot(t, v, "Color", c.orange); ylabel("voltage $v$ (V)");
xlabel("time $t$ (s)");
fprintf("amplitude ratio |Z| = %.3g ohm\n", max(abs(v)));
